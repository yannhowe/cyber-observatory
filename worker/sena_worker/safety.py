from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse

BLOCKED_HOSTS = {"localhost", "metadata.google.internal"}
ALLOWED_SCHEMES = {"https", "http"}


class UnsafeDestination(ValueError):
    pass


def _blocked_ip(ip: str) -> bool:
    addr = ipaddress.ip_address(ip)
    return bool(
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_multicast
        or addr.is_reserved
        or addr.is_unspecified
    )


def assert_safe_url(url: str, allowed_hosts: set[str] | None = None) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in ALLOWED_SCHEMES:
        raise UnsafeDestination("unsafe scheme")
    host = (parsed.hostname or "").lower()
    if not host or host in BLOCKED_HOSTS or host.endswith(".internal"):
        raise UnsafeDestination("blocked host")
    if allowed_hosts is not None and host not in allowed_hosts:
        raise UnsafeDestination("host not approved")
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise UnsafeDestination("unresolvable host") from exc
    for info in infos:
        ip = info[4][0]
        if _blocked_ip(ip):
            raise UnsafeDestination("private address")
    return url


def assert_safe_redirect(current: str, location: str, allowed_hosts: set[str]) -> str:
    from urllib.parse import urljoin

    nxt = urljoin(current, location)
    return assert_safe_url(nxt, allowed_hosts)
