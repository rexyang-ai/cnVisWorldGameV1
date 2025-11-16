import os
import json
import uuid
import logging
import random
import tornado.ioloop
import tornado.web
import tornado.websocket
import tornado.autoreload

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LOG_DIR = os.path.join(BASE_DIR, "logs")
os.makedirs(LOG_DIR, exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[
        logging.FileHandler(os.path.join(LOG_DIR, "dev.log"), encoding="utf-8"),
        logging.StreamHandler()
    ]
)

rooms = {"main": {"players": {}, "sockets": {}}}

class IndexHandler(tornado.web.RequestHandler):
    def get(self):
        self.render("templates/index.html")

class WSHandler(tornado.websocket.WebSocketHandler):
    def check_origin(self, origin):
        return True

    def open(self):
        self.room = "main"
        self.player_id = None
        logging.info("ws open")

    def on_message(self, message):
        try:
            data = json.loads(message)
        except Exception:
            return
        t = data.get("type")
        if t == "login":
            if self.player_id is not None:
                return
            p = data.get("data", {})
            if len(rooms[self.room]["players"]) >= 20:
                try:
                    self.write_message(json.dumps({"type":"error","data":{"code":"room_full"}}))
                finally:
                    self.close()
                return
            self.player_id = str(uuid.uuid4())
            rooms[self.room]["sockets"][self.player_id] = self
            # choose server-side spawn to avoid stacking
            def pick_spawn():
                for _ in range(50):
                    x = random.uniform(-20, 20)
                    z = random.uniform(-20, 20)
                    pos = [round(x, 2), 0, round(z, 2)]
                    ok = True
                    for other in rooms[self.room]["players"].values():
                        ox, oy, oz = other.get("position", [0, 0, 0])
                        if (ox - pos[0]) ** 2 + (oz - pos[2]) ** 2 < 4.0:
                            ok = False
                            break
                    if ok:
                        return pos
                return [0, 0, 0]
            spawn = pick_spawn()
            rooms[self.room]["players"][self.player_id] = {
                "id": self.player_id,
                "nickname": p.get("nickname") or "玩家",
                "gender": p.get("gender") or "male",
                "color": p.get("color") or "#00aaff",
                "avatar": p.get("avatar") or "male_1",
                "position": spawn,
                "rotation": p.get("rotation") or [0, 0, 0],
                "health": 100,
                "weapon": "sword"
            }
            self.write_message(json.dumps({
                "type": "state",
                "data": {
                    "selfId": self.player_id,
                    "players": list(rooms[self.room]["players"].values())
                }
            }))
            self.broadcast({
                "type": "join",
                "data": rooms[self.room]["players"][self.player_id]
            }, exclude_self=True)
            logging.info("player joined %s", self.player_id)
            return
        if self.player_id is None:
            return
        if t in ("move", "rotate", "switch_weapon", "attack", "chat", "set_style"):
            payload = {"type": t, "data": {}}
            if t == "move":
                pos = data.get("data", {}).get("position")
                if isinstance(pos, list):
                    rooms[self.room]["players"][self.player_id]["position"] = pos
                payload["data"].update({"id": self.player_id, "position": pos})
            if t == "rotate":
                rot = data.get("data", {}).get("rotation")
                if isinstance(rot, list):
                    rooms[self.room]["players"][self.player_id]["rotation"] = rot
                payload["data"].update({"id": self.player_id, "rotation": rot})
            if t == "switch_weapon":
                w = data.get("data", {}).get("weapon")
                if isinstance(w, str):
                    rooms[self.room]["players"][self.player_id]["weapon"] = w
                payload["data"].update({"id": self.player_id, "weapon": w})
            if t == "attack":
                target = data.get("data", {}).get("targetId")
                dmg = int(data.get("data", {}).get("damage", 10))
                if target and target in rooms[self.room]["players"]:
                    rooms[self.room]["players"][target]["health"] = max(0, rooms[self.room]["players"][target]["health"] - dmg)
                    payload["data"].update({"id": self.player_id, "targetId": target, "damage": dmg, "health": rooms[self.room]["players"][target]["health"]})
            if t == "set_style":
                s = data.get("data", {})
                for k in ("gender", "color", "avatar"):
                    v = s.get(k)
                    if v is not None:
                        rooms[self.room]["players"][self.player_id][k] = v
                payload["data"].update({"id": self.player_id, **s})
            if t == "chat":
                text = data.get("data", {}).get("text")
                payload["data"].update({"id": self.player_id, "text": text})
            self.broadcast(payload, exclude_self=False)

    def broadcast(self, payload, exclude_self=False):
        for pid, sock in list(rooms[self.room]["sockets"].items()):
            if exclude_self and pid == self.player_id:
                continue
            try:
                sock.write_message(json.dumps(payload))
            except Exception:
                pass

    def on_close(self):
        if self.player_id:
            rooms[self.room]["players"].pop(self.player_id, None)
            rooms[self.room]["sockets"].pop(self.player_id, None)
            self.broadcast({"type": "leave", "data": {"id": self.player_id}}, exclude_self=True)
            logging.info("player left %s", self.player_id)

def make_app():
    return tornado.web.Application([
        (r"/", IndexHandler),
        (r"/ws", WSHandler),
        (r"/static/(.*)", tornado.web.StaticFileHandler, {"path": os.path.join(BASE_DIR, "static")}),
    ], debug=True, autoreload=True)

if __name__ == "__main__":
    app = make_app()
    app.listen(8888)
    logging.info("Server listening at http://localhost:8888/")
    tornado.autoreload.start()
    tornado.ioloop.IOLoop.current().start()