"""출퇴근·명시적 휴게·주간 경계·급여 대조."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Callable

from packages.modules.attendance.rules import (
    DEFAULT_RULES,
    excluded_intervals,
    excluded_seconds,
    validate_rules,
    working_seconds,
)
from packages.platform.domain import (
    SEOUL,
    DomainError,
    Json,
    day,
    fields,
    integer,
    moment,
    text,
    uid,
    utcnow,
)
from packages.platform.storage import EncryptedStore

#: 기본 알림 기준이며 법적 근로시간 판정을 대신하지 않는다.
DEFAULT_WEEKLY_MINUTES = 52 * 60


class Attendance:
    def __init__(
        self, store: EncryptedStore, clock: Callable[[], datetime] = utcnow
    ) -> None:
        self.store = store
        self.clock = clock
        self.sessions = store.scope("attendance.sessions")
        self.payroll = store.scope("attendance.payroll")
        self.rules_repo = store.scope("attendance.rules")

    def rules(self) -> Json:
        rows = self.rules_repo.all()
        return {
            **DEFAULT_RULES,
            **(
                {key: value for key, value in rows[0].items() if key != "id"}
                if rows
                else {}
            ),
        }

    def save_rules(self, data: Json) -> Json:
        rules = validate_rules(data)
        self.rules_repo.put({"id": "preferences", **rules})
        return rules

    def set_overtime(self, data: Json) -> Json:
        fields(data, {"id", "overtime"})
        if type(data.get("overtime")) is not bool:
            raise DomainError("야근 여부를 확인해주세요.")
        with self.store.transaction():
            session = self.sessions.get(text(data, "id", 64))
            if session.get("superseded_by"):
                raise DomainError("이력에 보관된 기록은 변경할 수 없습니다.", 409)
            if session.get("overtime", False) != data["overtime"]:
                session.setdefault("corrections", []).append(
                    {
                        "at": self.clock().isoformat(),
                        "reason": "야근 여부 변경",
                        "previous": {
                            key: session.get(key, False)
                            for key in ("start", "end", "breaks", "overtime")
                        },
                    }
                )
                session["overtime"] = data["overtime"]
                return self.sessions.put(session)
            return session

    def list(self) -> list[Json]:
        return list(
            reversed(
                [
                    session
                    for session in self.sessions.all()
                    if not session.get("superseded_by")
                ]
            )
        )

    def active(self) -> Json | None:
        return next((row for row in self.list() if row["end"] is None), None)

    def history(self) -> list[Json]:
        versions = []
        for session in self.sessions.all():
            if session.get("superseded_by"):
                versions.append(
                    {
                        "id": f"replaced:{session['id']}",
                        "original_id": session["id"],
                        "start": session["start"],
                        "end": session["end"],
                        "breaks": session["breaks"],
                        "overtime": session.get("overtime", False),
                        "at": session["superseded_at"],
                        "reason": session["superseded_reason"],
                        "kind": "replaced",
                    }
                )
            for index, correction in enumerate(session.get("corrections", [])):
                if correction.get("previous"):
                    versions.append(
                        {
                            "id": f"corrected:{session['id']}:{index}",
                            "original_id": session["id"],
                            **correction["previous"],
                            "at": correction["at"],
                            "reason": correction["reason"],
                            "kind": "corrected",
                        }
                    )
        return sorted(versions, key=lambda version: version["at"], reverse=True)

    def event(self, action: str) -> Json:
        now = self.clock().isoformat()
        active = self.active()
        if action == "start":
            if active:
                raise DomainError("이미 근무 중입니다. 기존 기록을 확인해주세요.", 409)
            if any(
                moment(session["end"]) > moment(now)
                for session in self.list()
                if session["end"]
            ):
                raise DomainError(
                    "앞선 근무 기록과 겹칩니다. 시스템 시각과 정정 기록을 확인해주세요.",
                    409,
                )
            return self.sessions.put(
                {
                    "id": uid(),
                    "start": now,
                    "end": None,
                    "breaks": [],
                    "corrections": [],
                    "source": "clock",
                    "overtime": False,
                }
            )
        if active is None:
            raise DomainError("출근 기록이 없습니다.", 409)
        breaks = active["breaks"]
        on_break = bool(breaks and breaks[-1]["end"] is None)
        last = breaks[-1]["end"] or breaks[-1]["start"] if breaks else active["start"]
        if moment(now) < moment(last):
            raise DomainError(
                "시스템 시각이 이전 기록보다 이릅니다. 시간을 확인해주세요.", 409
            )
        if action == "break_start" and not on_break:
            breaks.append({"start": now, "end": None})
        elif action == "break_end" and on_break:
            breaks[-1]["end"] = now
        elif action == "finish":
            if on_break:
                breaks[-1]["end"] = now
            active["end"] = now
        else:
            raise DomainError("현재 상태에서 실행할 수 없는 근무 명령입니다.", 409)
        return self.sessions.put(active)

    def record(self, data: Json) -> Json:
        with self.store.transaction():
            return self._record_manual(data)

    def _record_manual(self, data: Json) -> Json:
        fields(data, {"id", "start", "end", "breaks", "reason", "overtime"})
        if "overtime" in data and type(data["overtime"]) is not bool:
            raise DomainError("야근 여부를 확인해주세요.")
        start, end = moment(text(data, "start", 40)), moment(text(data, "end", 40))
        if end <= start:
            raise DomainError(
                "퇴근 시각은 출근 시각보다 늦어야 합니다. 자정을 넘겼다면 퇴근 날짜를 다음 날로 지정해주세요."
            )
        if end - start > timedelta(days=7):
            raise DomainError(
                "한 번의 근무 기록은 7일을 넘을 수 없습니다. 출근·퇴근 날짜를 확인해주세요."
            )
        if end > self.clock() + timedelta(minutes=5):
            raise DomainError(
                "퇴근 시각이 현재보다 미래입니다(시계 오차 5분 허용). 예정 시각은 저장할 수 없으며, 근무 중에는 출근 기능을 사용해주세요."
            )
        reason = text(data, "reason", 240)
        identifier = text(data, "id", 64, False) or uid()
        breaks = data.get("breaks", [])
        if not isinstance(breaks, list) or len(breaks) > 100:
            raise DomainError("휴게 구간을 확인해주세요.")
        normalized = []
        intervals = []
        for interval in breaks:
            fields(interval, {"start", "end"})
            break_start, break_end = moment(text(interval, "start", 40)), moment(
                text(interval, "end", 40)
            )
            if break_end <= break_start:
                raise DomainError("휴게 종료 시각은 휴게 시작 시각보다 늦어야 합니다.")
            intervals.append((break_start, break_end))
        previous_end = None
        for break_start, break_end in sorted(intervals):
            if previous_end is not None and break_start < previous_end:
                raise DomainError("휴게 시간끼리는 겹치지 않게 입력해주세요.")
            previous_end = break_end
            normalized.append(
                {"start": break_start.isoformat(), "end": break_end.isoformat()}
            )
        now = self.clock()
        old = None
        overlaps = []
        for session in self.list():
            if session["id"] == identifier:
                old = session
                continue
            other_end = moment(session["end"]) if session["end"] else now
            if start < other_end and end > moment(session["start"]):
                overlaps.append(session)
        if data.get("id") and old is None:
            raise DomainError("정정할 근무 기록을 찾을 수 없습니다.", 404)
        corrections = old.get("corrections", []) if old else []
        corrections.append(
            {
                "at": now.isoformat(),
                "reason": reason,
                "previous": (
                    {
                        **{key: old[key] for key in ("start", "end", "breaks")},
                        "overtime": old.get("overtime", False),
                    }
                    if old
                    else None
                ),
            }
        )
        for session in overlaps:
            self.sessions.put(
                {
                    **session,
                    "superseded_by": identifier,
                    "superseded_at": now.isoformat(),
                    "superseded_reason": reason,
                }
            )
        return self.sessions.put(
            {
                "id": identifier,
                "start": start.isoformat(),
                "end": end.isoformat(),
                "breaks": normalized,
                "corrections": corrections,
                "source": "manual",
                "overtime": data.get(
                    "overtime", old.get("overtime", False) if old else False
                ),
                "replaces": list(
                    dict.fromkeys(
                        (old.get("replaces", []) if old else [])
                        + [session["id"] for session in overlaps]
                    )
                ),
            }
        )

    def seconds(
        self, session: Json, start: datetime, end: datetime, rules: Json | None = None
    ) -> int:
        return self._session_totals(
            session, start, end, self.rules() if rules is None else rules, self.clock()
        )[0]

    def _session_totals(
        self, session: Json, start: datetime, end: datetime, rules: Json, now: datetime
    ) -> tuple[int, float]:
        left = max(moment(session["start"]), start)
        right = min(moment(session["end"]) if session["end"] else now, end)
        if right <= left:
            return 0, 0.0
        breaks, other_exclusions = excluded_intervals(
            rules,
            left,
            right,
            session.get("overtime", False),
        )
        for interval in session["breaks"]:
            breaks.append(
                (
                    moment(interval["start"]),
                    moment(interval["end"]) if interval["end"] else now,
                )
            )
        return (
            working_seconds(left, right, breaks + other_exclusions),
            excluded_seconds(left, right, breaks),
        )

    def _daily_totals(
        self, first: date, days: int, sessions: list[Json], rules: Json
    ) -> list[Json]:
        beginning = datetime.combine(first, time.min, SEOUL)
        now = self.clock()
        daily = []
        for offset in range(days):
            start = beginning + timedelta(days=offset)
            end = start + timedelta(days=1)
            seconds = 0
            break_seconds = 0.0
            for session in sessions:
                work, rest = self._session_totals(session, start, end, rules, now)
                seconds += work
                break_seconds += rest
            daily.append(
                {
                    "date": start.date().isoformat(),
                    "seconds": seconds,
                    "minutes": seconds // 60,
                    "break_minutes": int(break_seconds // 60),
                }
            )
        return daily

    def daily_totals(self, first: date, days: int) -> list[Json]:
        sessions = self.list()
        daily = self._daily_totals(first, days, sessions, self.rules())
        active = next((session for session in sessions if session["end"] is None), None)
        now = self.clock().astimezone(SEOUL).date().isoformat()
        active_date = (
            moment(active["start"]).astimezone(SEOUL).date().isoformat()
            if active
            else None
        )
        return [
            {
                **row,
                "provisional": active_date is not None
                and active_date <= row["date"] <= now,
            }
            for row in daily
        ]

    def summary(
        self, when: date | None = None, limit: int = DEFAULT_WEEKLY_MINUTES
    ) -> Json:
        today = when or self.clock().astimezone(SEOUL).date()
        monday = today - timedelta(days=today.weekday())
        sessions = self.list()
        rules = self.rules()
        daily = self._daily_totals(monday, 7, sessions, rules)
        weekly_minutes = sum(row["seconds"] for row in daily) // 60
        active = next((session for session in sessions if session["end"] is None), None)
        current = daily[today.weekday()]
        return {
            "date": today.isoformat(),
            "week_start": monday.isoformat(),
            "daily": daily,
            "today_minutes": current["minutes"],
            "today_break_minutes": current["break_minutes"],
            "week_minutes": weekly_minutes,
            "limit_minutes": limit,
            "remaining_minutes": max(0, limit - weekly_minutes),
            "over_limit": weekly_minutes > limit,
            "active": active,
            "rules": rules,
            "provisional": active is not None,
            "missing_checkout": bool(
                active and self.clock() - moment(active["start"]) > timedelta(hours=24)
            ),
        }

    def save_payroll(self, data: Json) -> Json:
        fields(data, {"month", "expected_net", "received_net", "note"})
        month = text(data, "month", 7)
        day(month + "-01")
        expected = integer(data, "expected_net", 0, 10**12)
        received = (
            None
            if data.get("received_net") is None
            else integer(data, "received_net", 0, 10**12)
        )
        return self.payroll.put(
            {
                "id": month,
                "month": month,
                "expected_net": expected,
                "received_net": received,
                "difference": None if received is None else received - expected,
                "note": text(data, "note", 240, False),
            }
        )

    def payroll_list(self) -> list[Json]:
        return sorted(self.payroll.all(), key=lambda row: row["month"], reverse=True)
