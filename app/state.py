"""Short-lived session and case state, shared through Redis in production."""
from __future__ import annotations

import json
import os
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any


class StateStore:
    def __init__(self) -> None:
        self.prefix = os.getenv("REDIS_PREFIX", "ekagaz:v1")
        self._lock = threading.RLock()
        self._memory: dict[str, tuple[Any, float]] = {}
        self.redis = None
        redis_url = os.getenv("REDIS_URL")
        if redis_url:
            try:
                from redis import Redis
                self.redis = Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2, socket_timeout=2)
            except ImportError as exc:
                raise RuntimeError("Install the redis package to use REDIS_URL") from exc

    def ping(self) -> bool:
        if self.redis:
            return bool(self.redis.ping())
        return (os.getenv("E_KAGAZ_ENV", "development").lower() != "production" or os.getenv("SINGLE_INSTANCE", "false").lower() == "true")

    def _key(self, kind: str, identity: str) -> str:
        return f"{self.prefix}:{kind}:{identity}"

    def _memory_get(self, key: str) -> Any | None:
        with self._lock:
            item = self._memory.get(key)
            if not item:
                return None
            value, expires_at = item
            if expires_at <= time.monotonic():
                self._memory.pop(key, None)
                return None
            return value

    def _memory_set(self, key: str, value: Any, ttl: int) -> None:
        with self._lock:
            self._memory[key] = (value, time.monotonic() + ttl)

    def get_session(self, session_id: str) -> dict[str, str] | None:
        key = self._key("session", session_id)
        if self.redis:
            raw = self.redis.get(key)
            return json.loads(raw) if raw else None
        return self._memory_get(key)

    def touch_session(self, session_id: str, ttl: int) -> None:
        session_key = self._key("session", session_id)
        if self.redis:
            pipe = self.redis.pipeline()
            pipe.expire(session_key, ttl)
            index_key = self._key("session_cases", session_id)
            pipe.expire(index_key, ttl)
            for case_id in self.redis.smembers(index_key):
                pipe.expire(self._key("case", case_id), ttl)
            pipe.execute()
            return
        with self._lock:
            session = self._memory_get(session_key)
            if session:
                self._memory_set(session_key, session, ttl)
            index = self._memory_get(self._key("session_case_ids", session_id)) or set()
            for case_id in index:
                value = self._memory_get(self._key("case", case_id))
                if value:
                    self._memory_set(self._key("case", case_id), value, ttl)

    def create_session(self, session_id: str, csrf_token: str, ttl: int, absolute_ttl: int = 7200) -> None:
        key = self._key("session", session_id)
        value = {"csrf": csrf_token, "absolute_expires_at": str(time.time() + absolute_ttl)}
        if self.redis:
            self.redis.set(key, json.dumps(value), ex=ttl)
        else:
            self._memory_set(key, value, ttl)

    def save_case(self, case_id: str, session_id: str, case: dict[str, Any], ttl: int) -> None:
        key = self._key("case", case_id)
        value = {"owner": session_id, "analysis": case, "chat_count": 0}
        if self.redis:
            pipe = self.redis.pipeline()
            pipe.set(key, json.dumps(value, ensure_ascii=False), ex=ttl)
            pipe.sadd(self._key("session_cases", session_id), case_id)
            pipe.expire(self._key("session_cases", session_id), ttl)
            pipe.execute()
        else:
            self._memory_set(key, value, ttl)
            self._memory_set(self._key("session_cases", session_id), True, ttl)
            with self._lock:
                index_key = self._key("session_case_ids", session_id)
                ids = self._memory_get(index_key) or set()
                ids.add(case_id)
                self._memory_set(index_key, ids, ttl)

    def get_case(self, case_id: str, session_id: str) -> dict[str, Any] | None:
        key = self._key("case", case_id)
        if self.redis:
            raw = self.redis.get(key)
            if not raw:
                return None
            value = json.loads(raw)
        else:
            value = self._memory_get(key)
        if not value or value.get("owner") != session_id:
            return None
        return value

    def increment_chat(self, case_id: str, session_id: str, limit: int, ttl: int) -> bool:
        key = self._key("case", case_id)
        if self.redis:
            script = """
            local raw = redis.call('GET', KEYS[1])
            if not raw then return -1 end
            local case = cjson.decode(raw)
            if case.owner ~= ARGV[1] then return -1 end
            if tonumber(case.chat_count or 0) >= tonumber(ARGV[2]) then return 0 end
            case.chat_count = tonumber(case.chat_count or 0) + 1
            redis.call('SET', KEYS[1], cjson.encode(case), 'EX', ARGV[3])
            return 1
            """
            return int(self.redis.eval(script, 1, key, session_id, limit, ttl)) == 1
        value = self.get_case(case_id, session_id)
        if not value:
            return False
        if value["chat_count"] >= limit:
            return False
        value["chat_count"] += 1
        self._memory_set(key, value, ttl)
        return True

    def allow_rate(self, scope: str, limit: int, window_seconds: int) -> bool:
        key = self._key("rate", scope)
        if self.redis:
            script = """
            local count = redis.call('INCR', KEYS[1])
            if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
            return count
            """
            return int(self.redis.eval(script, 1, key, window_seconds)) <= limit
        with self._lock:
            current = self._memory_get(key) or 0
            if current >= limit:
                return False
            self._memory_set(key, current + 1, window_seconds)
            return True

    @staticmethod
    def _monthly_cost_key() -> tuple[str, int]:
        now = datetime.now(timezone.utc)
        month = now.strftime("%Y%m")
        seconds_remaining = (now.replace(day=28) + timedelta(days=4)).replace(day=1, hour=0, minute=0, second=0, microsecond=0) - now
        return month, max(60, int(seconds_remaining.total_seconds()) + 86400)

    def reserve_monthly_cost(self, amount_micros: int, budget_micros: int) -> bool:
        month, ttl = self._monthly_cost_key()
        key = self._key("ai_spend_usd_micros", month)
        if self.redis:
            script = """
            local used = tonumber(redis.call('GET', KEYS[1]) or '0')
            local amount = tonumber(ARGV[1])
            if used + amount > tonumber(ARGV[2]) then return 0 end
            local next = redis.call('INCRBY', KEYS[1], amount)
            if next == amount then redis.call('EXPIRE', KEYS[1], ARGV[3]) end
            return 1
            """
            return int(self.redis.eval(script, 1, key, amount_micros, budget_micros, ttl)) == 1
        with self._lock:
            used = self._memory_get(key) or 0
            if used + amount_micros > budget_micros:
                return False
            self._memory_set(key, used + amount_micros, ttl)
            return True

    def settle_monthly_cost(self, reserved_micros: int, actual_micros: int) -> None:
        month, ttl = self._monthly_cost_key()
        key = self._key("ai_spend_usd_micros", month)
        delta = max(0, actual_micros) - reserved_micros
        if not delta:
            return
        if self.redis:
            script = """
            local current = tonumber(redis.call('GET', KEYS[1]) or '0')
            local next = math.max(0, current + tonumber(ARGV[1]))
            redis.call('SET', KEYS[1], next, 'EX', ARGV[2])
            return next
            """
            self.redis.eval(script, 1, key, delta, ttl)
            return
        with self._lock:
            current = self._memory_get(key) or 0
            self._memory_set(key, max(0, current + delta), ttl)

    def delete_session(self, session_id: str) -> None:
        session_key = self._key("session", session_id)
        index_key = self._key("session_cases", session_id)
        if self.redis:
            case_ids = self.redis.smembers(index_key)
            keys = [session_key, index_key]
            for case_id in case_ids:
                keys.extend([self._key("case", case_id), self._key("rate", f"{session_id}:chat")])
            if keys:
                self.redis.delete(*keys)
            return
        with self._lock:
            ids = self._memory_get(self._key("session_case_ids", session_id)) or set()
            for case_id in ids:
                self._memory.pop(self._key("case", case_id), None)
            self._memory.pop(session_key, None)
            self._memory.pop(self._key("session_case_ids", session_id), None)


store = StateStore()
