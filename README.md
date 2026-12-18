# 免费拥抱世界互联网工具包

Route64 免费 IPv6 隧道 + Clash Verge，照着说明书一步步做，约 15 分钟装好，免费连上世界互联网：看网页、看视频、试 AI 对话。

这是免费备用线，不是长期主力；重要账号不要用它注册登录（边界见说明书文末）。

## 仓库里有什么

- `工具包说明书.md`：完整说明书，一页纸快速上手 + 详细版
- `Route64转Clash工具_离线版.html`：离线转换工具，双击用浏览器打开，把你的隧道配置转成 Clash 配置；完全不联网，私钥只在你自己电脑里转换
- `节点实测表.md`：八个节点实测数字（大理宽带，2025-12-15/16）

## 还需要装 Clash Verge（免费开源）

安装包体积大没放进仓库，去官方发布页下载 Windows 版即可：
https://github.com/clash-verge-rev/clash-verge-rev/releases

## 快速上手

1. 打开 route64.org 注册（登录用用户名，不用邮箱）
2. 新建 WireGuard 隧道，选东京 r1-tyo-jp，等状态变 ACTIVE，下载 .conf
3. 按说明书改 .conf 三处（加 MTU、DNS 两行，删 ping 行）
4. 装 Clash Verge，用转换工具把 .conf 转成 route64.yaml
5. 导入 Clash，开 TUN 模式，代理组选 Route64-东京
6. 打开 YouTube 能看视频，就是通了

详细步骤、常见坑、节点怎么选，都在 `工具包说明书.md`。

## 安全提醒

- .conf 文件里有你的私钥，不要把 .conf 或它的截图发任何人
- 一人一个 Route64 账号，不要多开（多开会被封全部账号）
- 不用绑卡、不用手机号
