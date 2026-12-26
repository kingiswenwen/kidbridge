# 彩虹桥家庭网站

[国内站](https://kidbridge.wynsunny.cn/) 默认中文，[国际站](https://kidbridge.wynsunny.top/) 默认英文。两个域名各自使用独立的腾讯云服务器、站长凭据、会话、额度和浏览器存储。语言切换保留本域名，偏好保存在本机，显式的 `?lang=zh` 或 `?lang=en` 优先。

## 本地改造版 · 团团的提问课

[设计依据、体验路径与当前边界](../docs/kidbridge-next/curiosity-lessons.md)。首页从问题出发。公开样课可独立体验，只有已登录站长在确认后能请求 GPT。AI 备课使用原有计划接口并显式传递 `adaptive: true` 与 `guided: true`。旧课程和原始请求继续使用既有格式。新版前端先在登录状态下检查 `quota.guidedLessons`，遇到不兼容的后端会在发起备课请求前停止。后端检查猜想、回应、补充任务、家庭活动，以及部分数量、方向和提示的一致性。家长仍要核对事实和练习答案。课堂的选择和操作只在本次页面内生效。

新增插图由 ImageGen 基于项目原角色创作。团团中英文开场、月亮课和部分样课提示使用 Sound 与已有的虚构讲述人声音录制，音频在 `public/static/kb-voice/discover`。无录音的内容仍依赖设备语音。影子剧场的幕布和小车使用本站原创 SVG，画面随操作变化。影子课的开场使用设备语音，公开绘本的分页面录音不变。

## 家长和孩子怎么用

- 首页可直接进入四幕示例课、听绘本或选一门学科。3、4、5、6 岁可以单独选，难度仍分为 3–4 岁和 5–6 岁两档。家长备课保留选题、设目标、改大纲、试播和审核交接。
- 数学 9 项，拼音 6 项，英语 12 项。英语有 8 个主题共 32 张图词卡，单词各有本站录音。拼音听音找图有 32 段普通话词语和 32 段中文例句。声母按 7 组示范，也可以展开全部 23 个。四本绘本提供完整的中英文分页面朗读音频。《团团的小树》和自由文本使用设备语音。首页直接听的三本书均有站内录音。朗读不可用时显示提示，听辨题可看双语文字继续。
- 探索课堂有调色、豆子发芽、影子、月相、行星公转、齿轮六个实验。演示简化了时间、尺寸和环境变量。各学科的旧课件链接会打开相应练习。
- 新书《另一只雨靴呢？》有 6 页，采用国内站生成的双语故事和插画，经人工审核后公开。孩子可在书末玩雨靴配对，数出每双有几只。原有《团团的小树》《绿色躲在哪儿？》《米米的影子剧场》《栗栗的月亮日记》各 8 页，支持中英切换、连续听、滑动和键盘翻页、长图下载、打印以及读完做实验。绘本馆还保留故事排序。公开书可发阅读链接，私人书只能导出后分享文件。
- “我的内容”合并了本机课程、站长自制绘本和收藏。数据管理支持导出 JSON 和分范围清理。退出站长账号会隐藏私有内容。共享设备请在退出前清理本机副本。公开练习不建立儿童账号，不存答题记录。旧版 uni-app 的数据不主动清理。

## 站长内测

站长入口只验证一个预设账号。会话最长 8 小时，点击退出可撤销。通过“账号”修改密码后，本站所有设备需重新登录。独立服务使用 scrypt 哈希，首次设置依靠 systemd 凭据。改密将新哈希原子写入权限为 0600 的 `owner-override.json`。管理员需要恢复访问时可按原有程序重置初始凭据，采用新盐并重启。启用 systemd 加密凭据的站点会在启动时从只读运行目录载入本站凭据。纯进程内模式仍会在重启后清空。

AI 备课由服务器根据目标生成大纲和两项互动。选择、排序、配对、点数、摆放、比较均在本站组件中执行，不运行模型返回的代码。数量题的判定独立于选项显示顺序。可从活动或公开绘本带入主题，提交前须确认内容安全。模板与 AI 分开，生成失败会明确报错。

切换主题、目标、年龄段、语言或修改绘本文字后，需要重新确认发送范围。自制绘本按主角动物、围巾颜色、称呼、年龄、主题、画风和页数生成。先审核中英文，开始插画后锁定文字。暂停在当前请求结束后生效。插画任务在服务端运行，离开后可从“我的创作”重开查看。重绘需确认页码和版本，新图保存成功才替换旧图。删除本机副本默认保留服务端文件，另选服务器删除才移除角色设定和插图，不返还已用名额。“本机数据”里也可查看和删除本站尚在管理期内的服务器文件。

文字与插画请求共享运营方设定的上限和截止日期。一次自动重试也计入实际请求。页面显示本站内测名额，不代表供应商账户的免费余额。生成仅使用虚构素材，不能录入孩子的身份信息或照片。使用前请核对 [OpenAI 数据留存说明](https://developers.openai.com/api/docs/guides/your-data) 和[支持地区](https://developers.openai.com/api/docs/supported-countries)。孩子端的实验、故事和学科练习无需调用模型。

## 本地开发和验证

在仓库根目录使用 Node 22.23 或 24。Web 项目使用 React 和 Vite，服务端使用 Node 内置 SQLite。

```sh
npm --prefix web ci
npm run dev:web
npm --prefix web run build
npm --prefix web run test:sites
npm run test:web
npm run test:storybook
python3 -m unittest discover -s tests/deployment
npm run build:regions
```

本地联调可分别运行 `FIXTURE_PORT=18989 node tests/storybook/fixture.mjs --serve` 和 `KB_LOCAL_FIXTURE=yes VITE_KB_AI=on npm run dev:web`。预览账号只用于隔离的本机服务，测试响应来自代码中的样例，不会连接真实模型。浏览器回归覆盖窄屏、直接链接、语音不可用、登录失败、退出、审核和续画。生产验证只读，不提交生成任务。

## 两站分别发布

`web/dist/kidbridge-domestic.tar.gz` 和 `web/dist/kidbridge-international.tar.gz` 分开部署。正式地区包默认跟随各自后端的站长会话，未登录时不显示创作权限。可用 `KB_DOMESTIC_AI=off` 或 `KB_INTERNATIONAL_AI=off` 单独构建不发起生成请求的版本。勿将密钥放入 Vite、公开网站或代码库。旧 `learning.html` 链接按照原有兼容映射转入新版。静态资源发布使用 `scripts/activate-server.py`，备份在站点目录外。现有 CI 自动发布目标仍为国内站，国际包需独立发布。

已有独立 Node 24 后端的服务器可用 `scripts/activate-api.py`，依次执行 `prepare` 和 `switch`，按需使用 `rollback`。参数为地区名、同一次发布的 32 位十六进制回执、40 位提交号、后端包 SHA-256。包名固定为 `backend.tar.gz`，放在脚本旁，仅含 `server/` 下的七个顶层 mjs 文件。脚本校验站点、模块、摘要与近期任务，在 `/opt/kidbridge/releases` 下备份，重启后验证环回地址，失败时回退。它不写密钥、不改 Nginx、不复制用户数据。进程内模式必须另行通过受限的本地套接字装载授权凭据，重启或回退代码都不会自动恢复凭据。同一套接字接受 `status` 或 `check-models`，分别返回配置状态和不带凭据的模型检查结果。使用 systemd 加密凭据时禁用套接字写入。生产的服务配置与初始凭据不随发布包更新。

## 教学素材

插画为本项目绘制，英文主题词、普通话词句和四本绘本的分页面朗读由 Sound 生成并核听。拼音例字、数字和颜色来自仓库原有教学音频。界面图标使用 Phosphor。国内站的运营主体及备案链接沿用[运营方官网](https://wynsunny.cn/)公开页脚。

月相参考 [NASA 月球问答](https://science.nasa.gov/moon/top-moon-questions/)，影子实验参考 [Smithsonian 学前光影活动](https://scienceinprek.si.edu/science-light-and-shadows)。


## GPT 连接与恢复

两站使用各自本机的后端接入 OpenAI API。站长可在“账号”检查文字模型和插画模型。检查读取模型目录，不发生成请求，也不能表示账户余额。符合条件的 [ChatGPT 订阅附赠 API 额度](https://developers.openai.com/api/docs/guides/chatgpt-api-credits)由所关联的 OpenAI 组织抵扣。到期与额度耗尽后按服务端限制停止。不要把 ChatGPT 网页会话或其他项目的凭据交给本应用。

生产服务使用 `LoadCredentialEncrypted=kidbridge-ai:/etc/kidbridge/kidbridge-ai.cred` 和 `KB_USE_SYSTEMD_AI=yes`。凭据由本机 systemd 在启动时解密，应用只读取 `CREDENTIALS_DIRECTORY` 中的指定文件。加密文件绑定本机，迁移时需要在目标机重新安装。受管模式不会使用遗留环境变量，也不接受运行时套接字换钥。网络设置由运维在各机独立配置，保持证书校验和 OpenAI 官方 API 地址。详见 [systemd 加密凭据](https://www.freedesktop.org/software/systemd/man/latest/systemd-creds.html)。

试用期从 `FREE_ONLY_MONTH` 与 `FREE_UNTIL` 取交集。一个周期横跨两个月时可用逗号分隔两个获准的月份，并设置明确的 UTC 截止时刻。按北京时间统计日、月用量。独立服务器若共用同一组织，应分配上限以控制两站合计请求数。不得把站内剩余请求次数当成 OpenAI 的免费余额。

### 站长个人备用

文字通道可在项目模型中设置。订阅优先时，只有明确的订阅限额会触发本站 API 备用。额度恢复后在后台手动重测当前订阅，即可恢复优先使用。插画始终需要独立 API。参阅 [本机授权组件](../tools/owner-plan/README.md)。服务器未配置组件或尚未授权时不启用备用。两台服务器分别授权，公开玩法和其他账号不使用个人套餐。图像 API 暂停时，站长仍可保存和修改文字草稿，之后从缺失页继续绘制。站内日限额和月限额持续生效。
