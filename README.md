# 免费拥抱世界互联网工具包

将单个 Route64 WireGuard 隧道的配置离线转为 Clash Verge Rev 使用的 Mihomo YAML。Route64 官网列有免费 IPv6 Tunnelbroker，服务按尽力而为原则提供，实际可用性未核实。

## 快速上手

1. 在 [Route64](https://route64.org/) 注册并登录，按后台提示创建 WireGuard 隧道，下载自己的 .conf。
2. 从 [Clash Verge Rev 官方发布页](https://github.com/clash-verge-rev/clash-verge-rev/releases) 下载适合自己电脑的 Windows 安装包，仓库未附安装程序。
3. 按[工具包说明书](工具包说明书.md)核对配置。将[离线转换工具](Route64转Clash工具_离线版.html)下载到本机，用浏览器打开，粘贴配置，生成并下载 route64.yaml。
4. 先关闭其他 TUN，再导入本地配置，启用 TUN，在「免费备用」组选 Route64-东京。此名称固定，实际端点取自配置。

**启用前核对分流**：转换器会忽略 AllowedIPs 和自定义路由，使用固定 TUN 和直连规则。需要保留原路由限制时请勿启用。纯 IPv4 配置需显式填写 IPv4 DNS。

[八站实测表](节点实测表.md)汇总八个节点和两次单列复测，年份未核实。

.conf 和生成的 YAML 均含私钥，请勿分享文件、粘贴内容或截图。Route64 禁止多账号，详见[服务条款](https://route64.org/terms/)。

## 离线测试

在仓库根目录用 Node.js 18 或更高版本运行 `node --test`。测试只用虚构配置和模拟的浏览器接口，无需安装依赖。
