# 我的虚拟世界（Minecraft 风格多人 3D Web 游戏）

> 使用 Tornado + WebSocket 提供服务端，Three.js 构建 3D 场景，支持同房间最多 20 人在线互动、聊天、近战 PK、武器切换与血条显示。项目为前后端一体，启用调试与热加载模式。

## 功能概览
- 登录：昵称、性别、衣服颜色、头像（2 男、2 女）
- 场景：无限地面、随机房子/石头/树木，方块化风格
- 角色：方块人 3D 模型，WASD 行走、鼠标视角，身体朝向与移动方向同步
- 聊天：回车打开输入框，发送后人物头顶显示气泡消息（自动消失）
- PK：默认武器为剑，可切换斧；近身左键攻击，受击者血条下降
- 限额：同房间最多 20 人，满员时拒绝登录并提示 `room_full`
- 日志：服务端将开发日志输出到 `logs/dev.log`

## 技术栈
- 3D：`three.js`
- 通信：`WebSocket`
- 服务端：`python3` + `tornado`
- 前端：`HTML5 + CSS3 + JS`

## 快速开始（Windows）
```powershell
# 1. 创建并激活虚拟环境
python -m venv venv
.\nvenv\Scripts\Activate.ps1

# 2. 安装依赖
pip install -r requirements.txt

# 3. 启动开发服务器（启用 debug/热加载）
python server.py
# 访问 http://localhost:8888/
```

> 若 PowerShell 执行策略限制激活脚本，可使用：`venv\Scripts\python server.py` 直接运行，或以管理员权限执行：`Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`。

## 目录结构
```
cnVisWorldGameV1/
├─ server.py                 # Tornado Web + WebSocket 入口与路由
├─ requirements.txt          # Python 依赖
├─ templates/
│  └─ index.html             # 登录与游戏页面
├─ static/
│  ├─ css/styles.css         # 基础样式
│  └─ js/
│     ├─ net.js              # WebSocket 客户端封装
│     └─ game.js             # Three.js 场景、玩家与交互逻辑
├─ tests/
│  └─ test_server.py         # 服务端 WebSocket 登录单测
└─ logs/
   └─ dev.log                # 运行日志（自动生成）
```

## 操作说明
- 移动：`W` `A` `S` `D`
- 视角：鼠标移动（需指针锁定，登录后点击画布获取指针锁）
- 聊天：`Enter` 打开/发送；空消息或点击外部自动关闭；消息气泡 3 秒后自动消失
- 攻击：鼠标左键（近身范围约 2m 内有效）
- 切换武器：`1` 剑、`2` 斧

## WebSocket 消息协议
- 连接：`ws://<host>/ws`
- 消息格式：`{ type: string, data: any }`

常用类型：
- `login` 发送：`{ nickname, gender, color, avatar }`
- `state` 接收：`{ selfId, players: Player[] }`
- `join` 接收：`Player`
- `leave` 接收：`{ id }`
- `move` 发送/接收：`{ id, position: [x,y,z] }`
- `rotate` 发送/接收：`{ id, rotation: [x,y,z] }`
- `chat` 发送/接收：`{ id, text }`
- `switch_weapon` 发送/接收：`{ id, weapon }`
- `attack` 发送/接收：`{ id, targetId, damage, health }`（health 为目标当前血量）
- `set_style` 发送/接收：`{ id, gender?, color?, avatar? }`
- `error` 接收：`{ code }`（如 `room_full`）

玩家对象示例：
```
{
  id: string,
  nickname: string,
  gender: 'male'|'female',
  color: '#RRGGBB',
  avatar: 'male_1'|'male_2'|'female_1'|'female_2',
  position: [x,y,z],
  rotation: [0,yaw,0],
  health: number,
  weapon: 'sword'|'axe'
}
```

## 开发与热加载
- Tornado `debug=True, autoreload=True`，修改 `server.py` 或静态资源后自动重载。
- 路由：`/`（页面）、`/ws`（WebSocket）、`/static/*`（静态资源）。
  - 参考：`server.py:133-145` 启动入口，`server.py:134-138` 路由配置。

## 测试
```powershell
# 运行服务端单测
python -m unittest discover -s tests -p "test_*.py" -q
```
- 登录消息返回 `state` 的基础验证：`tests/test_server.py:1-33`

## 关键实现位置
- 服务端事件处理与广播：`server.py:82-115`
- 随机出生点与满员限制：`server.py:48-53`, `server.py:54-76`
- 玩家移动与方向同步：`static/js/game.js:297-313`
- 近战攻击与本地挥击反馈：`static/js/game.js:328-331`, `static/js/game.js:160-172`
- 受击闪烁与血条更新：`static/js/game.js:174-184`, `static/js/game.js:292`
- 聊天气泡绘制与自动消失：`static/js/game.js:292`

## 常见问题
- 无法控制视角：登录后点击画布以获取指针锁；打开聊天会暂时释放锁，发送或关闭后会自动恢复。
- 左键无攻击：需与目标靠近至约 2m 内；单人场景也会看到本地挥击动画。
- 浏览器建议：最新版本 Chrome/Edge，确保 WebGL 与指针锁可用。

## 许可
本项目为学习与演示用途，未配置开源许可条款，如需商用请自行评估并补充许可。