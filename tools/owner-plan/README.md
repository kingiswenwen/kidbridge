# Owner Plan

这是供站长在自托管机器上使用的个人工具。它通过 [Sign in with ChatGPT](https://developers.openai.com/siwc/token-sharing-open-source) 获取本人授予的套餐权限，只服务于本人任务。公众访问、共享账号和商业托管应用不应使用个人凭据。公开业务仍要独立配置 API。如希望在托管产品中向其他用户提供套餐接入，先按官方文档申请适用的权限。

## 使用范围

- 网站原有 API 优先。站长登录后，缺少密钥、密钥失效、已明确耗尽额度，或站点的免费 API 授权窗口到期时，才可选择已授权的文字备用。沿用原有创作上限和内容检查。普通限流、策略拒绝、内容错误、超时和网络故障不触发第二次提交。
- `family` 只接受私有备课、绘本文字。`life` 是可选的管理员配置，只供经过服务端验证的本人任务使用。两者不共用授权。分别部署的站点保持不同的主机 ID 和可撤销的独立会话。
- 通过 [Responses API](https://developers.openai.com/siwc/token-sharing-open-source) 流式处理。只接受完成事件中的完整 JSON。没有浏览器、命令行、外部工具调用或文件检索。图片理解仅接受明确选择的本地数据。请参阅[预览限制](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)，生成插画、语音转写和向量化仍需独立 API。
- 不自动购买额度。套餐有独立限额，用户可以在 [ChatGPT 用量设置](https://chatgpt.com/settings/usage) 管理用量。命中限制时停止新请求，在恢复后通过本机工具确认。身份或地区限制不会自动重试。

## 安装与维护

使用 Node 22 或更高版本。此目录有独立的锁文件。在此运行 `npm ci --ignore-scripts` 和 `npm test`。本机和服务器都需要运行库 `jose`。不要把授权页打包进公开网站。

在自有服务器上安装独立的低权限服务用户和同名组 `owner-plan`。示例服务单元见 `owner-plan.service`。程序安装在 `/opt/owner-plan/current`，只允许 root 修改。根据实际安装目录选择 Node 的绝对路径。读取以下两个仅限管理员访问的文件。

- `/etc/owner-plan/hosts.json` 将每个启用的配置名映射到独立持久化的 `urn:uuid:` 主机标识。首次安装时用 UUID v4 生成。升级时保留原文件，禁止跨机器复制。
- `/etc/owner-plan/master.cred` 是经 systemd-creds 用主机密钥封装的 32 字节随机值，凭据名为 `owner-master`。不要覆盖已部署的密钥。授权记录通过 JWE 独立加密，保存在服务用户私有的状态目录中。正常更新原子替换，并串行刷新。切换主机时按[自托管指引](https://developers.openai.com/siwc/token-sharing-open-source/self-hosted-vms)为新环境单独授权。

服务没有 TCP 监听。站长站点的后端可用补充组 `owner-plan` 和环境变量 `KB_OWNER_PLAN_SOCKET=/run/owner-plan/family.sock` 接入。管理与本人任务套接字仅限服务用户和系统管理员访问。不要将套接字映射成公开 HTTP 代理。若需要联网代理，复用主机已有的代理环境及兼容的 Node 运行参数。无需修改其他站点或公共网络设置。

## 本机授权

1. 在本机单独保存权限为 0600 的连接配置。只填写机器名和已配置的 SSH 别名，保留主机密钥校验。下面的名称都是示例，未使用的地区可省略。只有配置了相应个人应用的主机才可授权。
2. 运行 `node authorize.mjs /path/to/connections.json`，在本机浏览器打开输出的环回地址。逐项点 **Continue with ChatGPT**，在 OpenAI 页面确认账户、工作区和套餐权限。不要复制地址栏、验证码或登录文件。
3. 授权工具验证 PKCE、回跳状态、签名、签发方、接收方、到期时间、随机数和授权范围。凭据经 SSH 标准输入只发送到对应服务。首次连接会校验模型目录；服务器使用目录中可用的模型，本人可在管理页另选。
4. 在授权页查看状态。需要断开时，展开管理连接并明确确认。请在关闭终端前完成所有回跳。日后可再次运行本机工具，不需要常驻本地授权网页。

```json
{
  "cn": {"hostname":"example-host","args":["-T","-o","BatchMode=yes","-o","StrictHostKeyChecking=yes","-o","IdentitiesOnly=yes","my-private-host"]},
  "en": {"hostname":"example-second-host","args":["-T","-o","BatchMode=yes","-o","StrictHostKeyChecking=yes","-o","IdentitiesOnly=yes","my-other-host"]}
}
```

不要记录全部环境变量、授权 URL、响应正文、令牌、用户任务、证件信息或模型输入。回滚时先禁用对应应用的套接字集成，再停用服务。不要删除已有的书稿、图片或 API 配置。

## 从管理后台切换模型

授权保留在各自机器上。管理后台只请求模型目录、授权状态、检查和保存四项操作。每个项目独立保存文字策略、模型选择、修改时间和上一版设置。切换采用版本校验，不会把默认模型覆盖到另一站。原有部署未设置项目模型时，继续沿用服务环境中的模型和之前授权的订阅模型。

为便于自托管，站点仅接受固定路径 `POST /api/storybook/project-settings` 的服务端 Ed25519 签名请求。验证公钥由 `KB_CONSOLE_PUBLIC_KEY` 提供（SPKI DER 的 Base64 表示）。未配置公钥时关闭此入口。签名覆盖用途、站点、时刻、随机标识和完整操作内容。后台签名私钥必须只留在受信任的管理服务器上。不同站点不能互相复用同一条签名指令。禁止把私钥或管理接口配置放入前端变量。

站点编辑器从本站 API 读取可用模型。备课和故事分别选择文字模型，插画仅接入图片 API。个人订阅模型仅接受授权目录内的选项。检查只确认目录和模型可见性，不保证余额充足，也不发起收费推理。登录、额度上限、内容检查与该管理入口相互独立。

目录查询成功后，同一站点可在两分钟内复用已核对的模型列表，例如先检查、再保存。点「刷新模型」会跳过缓存，重新请求目录。校验版本、当前授权与实际生成请求不使用该缓存。文字选项排除了专用的语音、搜索和医疗模型。
