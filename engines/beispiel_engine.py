"""Beispiel-Engine für Water Sort Puzzle, nur mit der Python-Standardbibliothek.

Starten:   python beispiel_engine.py
Im Spiel:  WaterSort.connectEngine("ws://127.0.0.1:8765")   (Browserkonsole, F12)

Zum Ändern reicht die Funktion choose_move(). Der Rest ist die Verbindung.
"""
import base64
import hashlib
import json
import socketserver
import struct
import sys

HOST, PORT = "127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8765
MAX_FRAME = 1 << 20


# ---------------------------------------------------------------- Engine

def run_length(tube):
    n = 0
    while n < len(tube) and tube[-1 - n] == tube[-1]:
        n += 1
    return n


def pour(state, a, b, capacity):
    new = list(state)
    if a == b:                                        # Zentrifuge: Inhalt umdrehen
        new[a] = state[a][::-1]
        return tuple(new)
    n = min(run_length(state[a]), capacity - len(state[b]))
    new[b] = state[b] + state[a][-n:]
    new[a] = state[a][:-n]
    return tuple(new)


def find_path(start, capacity, rules=None, limit=100_000):
    """Tiefensuche ohne Rekursion. Liefert eine Liste aus (from, to) oder None.

    rules: Spezialgläser aus state["specials"], nach Glasnummer.
    """
    rules = rules or {}

    def finished(t):
        return len(t) == capacity and run_length(t) == capacity

    def solved(state):
        return all(not t or finished(t) for t in state)

    already = sum(map(finished, start))

    def kind(state, spun, i):
        """Fähigkeit, die gerade wirkt: '', 'lock', 'filter', 'valve' oder 'spin'."""
        rule = rules.get(i)
        if not rule:
            return ""
        if rule["type"] == "lock":
            return "lock" if sum(map(finished, state)) - already < rule["missing"] else ""
        if rule["type"] == "spin":
            return "" if i in spun else "spin"
        return rule["type"]

    def moves(state, spun):
        kinds = [kind(state, spun, i) for i in range(len(state))] if rules else [""] * len(state)
        out = []
        for a, src in enumerate(state):
            if not src or finished(src) or kinds[a] in ("lock", "valve"):
                continue
            run, empty_seen = run_length(src), False
            if kinds[a] == "spin" and run < len(src):
                out.append((False, 0, a, a))
            for b, dst in enumerate(state):
                if a == b or len(dst) >= capacity or (dst and dst[-1] != src[-1]) or kinds[b] == "lock":
                    continue
                if kinds[b] == "filter" and rules[b]["color"] != src[-1]:
                    continue
                if not dst and not kinds[b]:
                    if (run == len(src) and not kinds[a]) or empty_seen:
                        continue
                    empty_seen = True
                out.append((bool(dst), min(run, capacity - len(dst)), a, b))
        out.sort(key=lambda m: (m[0], m[1]))          # das Beste zuletzt, pop() nimmt es zuerst
        return out

    def key_of(state, spun):
        return tuple(sorted((i if kind(state, spun, i) else -1, t) for i, t in enumerate(state)))

    if solved(start):
        return []
    none = frozenset()
    seen, path, stack = {key_of(start, none)}, [], [(start, none, moves(start, none))]
    while stack and len(seen) < limit:
        state, spun, options = stack[-1]
        if not options:
            stack.pop()
            if path:
                path.pop()
            continue
        _, _, a, b = options.pop()
        new, now = pour(state, a, b, capacity), spun | {a} if a == b else spun
        key = key_of(new, now)
        if key in seen:
            continue
        seen.add(key)
        path.append((a, b))
        if solved(new):
            return path
        stack.append((new, now, moves(new, now)))
    return None


class Engine:
    def __init__(self):
        self.plan, self.expected = [], None

    def choose_move(self, state):
        """Bekommt den Zustand als dict, liefert (from, to) oder None."""
        tubes, capacity = tuple(tuple(t) for t in state["tubes"]), state["capacity"]
        if not self.plan or tubes != self.expected:
            rules = {x["tube"]: x for x in state.get("specials", [])}
            self.plan = find_path(tubes, capacity, rules) or []
        if not self.plan:
            return None
        a, b = self.plan.pop(0)
        self.expected = pour(tubes, a, b, capacity)
        return a, b


# ------------------------------------------------------------ Verbindung

class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        if not self.handshake():
            return
        print("Spiel verbunden", flush=True)
        engine = Engine()
        try:
            self.send({"type": "hello", "name": "Python-Engine"})
            while True:
                text = self.receive()
                if text is None:
                    break
                msg = json.loads(text)
                kind = msg.get("type")
                if kind == "state":
                    move = engine.choose_move(msg)
                    if move is None:
                        self.send({"type": "resign", "id": msg["id"]})
                    else:
                        self.send({"type": "move", "id": msg["id"], "from": move[0], "to": move[1]})
                elif kind == "error":
                    print("Zug abgelehnt:", msg.get("message"), flush=True)
                    engine.plan = []
                elif kind == "win":
                    print("Gelöst in", msg.get("moves"), "Zügen", flush=True)
        except (OSError, ValueError, KeyError) as error:
            print("Verbindung abgebrochen:", error, flush=True)
        print("Spiel getrennt", flush=True)

    def handshake(self):
        headers = {}
        self.rfile.readline(4096)
        for _ in range(100):
            line = self.rfile.readline(4096).decode("latin-1").strip()
            if not line:
                break
            name, _, value = line.partition(":")
            headers[name.lower()] = value.strip()
        key = headers.get("sec-websocket-key")
        if not key:
            self.wfile.write(b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n")
            return False
        digest = hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()
        self.wfile.write((
            "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
            "Sec-WebSocket-Accept: " + base64.b64encode(digest).decode() + "\r\n\r\n").encode())
        return True

    def exactly(self, n):
        data = self.rfile.read(n)
        if len(data) < n:
            raise ConnectionError("Gegenseite hat geschlossen")
        return data

    def frame(self, opcode, payload):
        n = len(payload)
        head = bytes([0x80 | opcode])
        if n < 126:
            head += bytes([n])
        elif n < 65536:
            head += bytes([126]) + struct.pack(">H", n)
        else:
            head += bytes([127]) + struct.pack(">Q", n)
        self.wfile.write(head + payload)

    def send(self, message):
        self.frame(1, json.dumps(message).encode())

    def receive(self):
        """Liefert den nächsten Text oder None, wenn das Spiel die Verbindung schließt."""
        parts = b""
        while True:
            first, second = self.exactly(2)
            opcode, n = first & 0x0F, second & 0x7F
            if n == 126:
                n = struct.unpack(">H", self.exactly(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self.exactly(8))[0]
            if n > MAX_FRAME:
                raise ValueError("Nachricht zu groß")
            mask = self.exactly(4) if second & 0x80 else b"\0\0\0\0"
            data = bytes(c ^ mask[i % 4] for i, c in enumerate(self.exactly(n)))
            if opcode == 8:
                self.frame(8, data[:2])
                return None
            if opcode == 9:
                self.frame(10, data)
            elif opcode in (0, 1):
                parts += data
                if first & 0x80:
                    return parts.decode()


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = sys.platform != "win32"
    daemon_threads = True


if __name__ == "__main__":
    with Server((HOST, PORT), Handler) as server:
        print(f"Engine wartet auf ws://{HOST}:{PORT}  (Beenden mit Strg+C)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
