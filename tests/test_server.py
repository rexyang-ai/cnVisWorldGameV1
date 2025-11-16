import json
import unittest
import tornado.testing
import tornado.ioloop
import tornado.websocket
from server import make_app

class WSLoginTest(tornado.testing.AsyncTestCase):
    def setUp(self):
        super().setUp()
        self.app = make_app()
        sock, port = tornado.testing.bind_unused_port()
        self.port = port
        self.server = self.app.listen(port)

    def tearDown(self):
        self.server.stop()
        super().tearDown()

    @tornado.testing.gen_test
    async def test_login_state(self):
        url = f"ws://localhost:{self.port}/ws"
        conn = await tornado.websocket.websocket_connect(url)
        payload = {"type":"login","data":{"nickname":"测试","gender":"male","color":"#00aaff","avatar":"male_1"}}
        conn.write_message(json.dumps(payload))
        msg = await conn.read_message()
        d = json.loads(msg)
        assert d["type"] == "state"
        assert "selfId" in d["data"]
        conn.close()

if __name__ == '__main__':
    unittest.main()