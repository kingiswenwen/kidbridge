# Prototype Instructions

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

KidBridge redesign decisions, 2026-12-24
- The parent chooses a topic and learning goal first. The child plays only after the parent reviews a personalized lesson.
- Use the selected third parent-home design with the green illustrated cloth-bound book on the left, and editable topic, three goal choices, age, language and outline action on the right.
- Maintain equivalent Chinese and English workflows. No automatic publishing or paid requests from this prototype.

Current product scope, superseding previous prototype choices
- Keep the selected parent-first layout. Math, Pinyin and English are independent activities with new content. Keep interactive lessons and picture books.
- Remove mistake review, learning statistics, archive navigation and answer history. Do not erase old site storage.
- Chinese and international sites have separate Tencent hosts. Build independent deliverables. Do not route the international site through the domestic site.

Owner pilot, 2026-12-24
- Keep one site-native owner login, no registration and no subscriptions or payments.
- Only authenticated owner sessions may use the live model, including direct HTTP requests and generated images. Never fall back from failed AI requests to local lessons.
- Keep public lessons, games and picture books accessible without signing in. Do not bring back score history.

2026-12-25 family usability update
- Keep the green book and goal-based parent lesson builder. Put one-tap play and reading on the public home, keep separate subject entry points, and separate hands-on exploration from practice without losing old URLs.
- Public activities require no registration. Keep owner tools private and label their scope. Distinguish on-device content and service-side resources. Never publish a private book automatically.
- Both domains share usability fixes. The domestic footer uses the operator and registration links from the owner's main website. Preserve the international language default and local language selection.

December 25, 2026 — owner verification and published sample
- Keep both installations on the OpenAI API. Region selection, language and the signed-in owner's access are separate. No proxy details, account credentials, private image links or secrets in the client.
- The owner approved publishing the fully fictional six-page math story about a pair of yellow rain boots. Keep all earlier books on the shelf. Other generated work stays private by default.
- Publish via dev and verified promotion to main. Deliver the international web package independently from the same revision.

Personal plan continuity, 2026-12-25
- Both installations keep the API as primary. The authenticated site owner may authorize a separate private ChatGPT plan fallback for lessons and story text on each self-hosted installation.
- Never use the owner's plan for anonymous content or other accounts. Keep daily and monthly limits, saved text drafts and unfinished pages. Illustration generation still requires its own API availability.
- Indicate the active text route and link to ChatGPT usage settings only in the authenticated owner experience. Do not include tokens or expose the private authorization page.

2026-12-26 · Parent and child discovery
- Start with a child's question and the parent's goal. Give Tuantuan something to do with a prediction, an experiment, help and the child's explanation. An AI button alone does not make a teaching experience.
- Show how the next activity responds to a need for help. Keep answers on the device for this session only. Expose both possible paths before handoff. Label public samples explicitly and never claim to hear a child.
- Both family sites now use the site owner's private subscription first for eligible text. Only an explicit subscription usage limit enables an API fallback. Keep illustration API use separate.

2026-12-26 · 双站实测整改
- 公开主导航以家长备课为入口。站长登录和 AI 创作放在页脚，权限仍由服务端核验。
- 按本次操作逐级给线索，示范和高亮用同一盘面。图片或声音失败时保留可操作的文字线索。
- 学习记录只在本机展示最近打开的公开内容。不要保存逐题作答、成绩或私有作品信息。
- 年龄调整保留表单和同意状态。生成前说明本次用量，区分站内插画名额与运营方 API 请求上限。

2026-12-26 · 双站朗读
- 朗读失败时优先恢复完整语音。保留站内录音、用户手势初始化和本地备用合成，禁止因空回调自动翻页。
- 移动浏览器模拟、实际音频解码和 iOS 或微信真机扬声器验收分开记录。

2026-12-26 · 双站 79 分复测
- 公开说明 AI 功能和使用方式，站长权限独立。
- 逐页核对出场顺序、总数、物品和印迹。重绘前确认，成功后重新审核图像版本。
- 刷新只按任务 ID 查询，不重发生成请求。费用区分预占、结算、退回与实际请求上限。
- 阅读语言独立于站点语言，保存每本书进度。连错提示逐级递进，听辨第二次只提示开头。

2026-12-27 · 双站 86 分复测
- 整物均分用商和余数校验，每人一样多，不够一轮的留在外面。示范只展示完整轮次。
- 动物脚印默认小爪印，明确的鞋印才画鞋纹。句末和结尾的可见关键物品也要审核。
- 访客看到配置上限和站长入口，不公开账户余额或流水。站长看实际可用次数，并解释日上限与共享月限。
- 确认自定义备课主题保留已勾选的同意，进行中的同一任务刷新恢复原确认，不自动发起新请求。

2026-12-27 · 双站 87 分复测
- 生成失败、计次和本机保存状态按任务编号核对，未确认送达状态的请求不能自动重复发送。
- 私人原图和已有作品保持不变。连读切页先等插画解码，使用同一版本的阅读缓存。
- 新书插画余量不足时明确指出受影响的功能，备课仍按文字与每日名额独立判断。

2026-12-27 · 双站 92 分复测
- 阅读时优先当前页、下一页和末页，限并发预载本书其余阅读图。节流模式只预取下一页。
- 快速进入已加载的大纲时不显示准备遮罩。简化练习后回到同一概念动手验证，朗读连点给清晰的文字说明。

2026-12-27 · 双站 94 分复测
- 年龄段以最近一次明确选择为准，允许在同一标签页切换主题和刷新后沿用。
- 均分保留虚构情境与角色，第三步直接更换总量。大纲、预览、盘面和验算同步。
- 阅读先显示对应页缩略图，私有图只在登录后加载。重复点击朗读要明确告知不会重复播放。

2026-12-27 · 双站 96 分复测
- 首次直接进入内容、备课或家长核对时，脚本下载和权限检查阶段都要显示本地化骨架及加载文字。
- 编辑主题、改编和恢复草稿时优先保留本标签页明确选择的年龄段，原有作品不变。
- 简化分盘题后接入已预览的独立迁移题；家长核对即使跳过简化练习，也要能看到迁移题。不要自动重做原题。
- 英文名额、课、书和请求的数量为 1 时使用单数。

2026-12-27 · 96 分复测后
- 大纲里独立路线指向第 3 幕，只在该幕列题目和答案。家长核对小结只列已完成的正确结论。
- 均分练习用完整一轮和非零余数过渡到独立挑战，不能退化成 2 个刚好分给 2 人。
- 中文加载提示用双省略号“……”，英文仍用单个“…”。

2026-12-27 · 97 分复测
- 如果分步题是原题分完若干整轮后的余量，说明原总数、每人已有的数量和剩余量。保留已分的整轮，独立迁移题再清盘。
- 家长核对和公开体验课默认手动点读，重新进入不自动播。预览和家长核对同一段朗读只显示一个停止控件。

2026-12-27 · 预览交接
- 离开预览、切换幕次及进入家长核对都要先停止现有朗读，丢弃迟到的合成或播放回调。家长核对仍只在主动点读时播放。
- 不从提交次数推断孩子换过分法，挑战页与总结只描述已观察到的结果。

2026-12-27 · 预览首次朗读
- 预览准备本地语音资源时不播放、不发送文字。首次启动失败可自动重试一次，需用户手势时给出手动播放提示。
- 停止、离开预览、切换幕次或开始新朗读，必须同时取消旧的待重试任务。

2026-12-27 · 均分题评价
- 上一题的尝试记录只决定教学路线。当前题核对后按本题实际表现表扬，错分再改对时肯定调整，标题、提示和点读内容一致。

2026-12-27 · 深度复测
- 选择年龄时只列出适龄卡片。家长可直接预览已存课程，目录卡片使用站点语言，课堂保留原课语言。
- 公共图先显示同一幅图的压缩版本，保留清晰图、原图和私有图片鉴权。绘本入口标明续读页码，阅读偏好按界面语言分别保存。
- 额度耗尽时首页明确说明，保留本机模板入口。分开显示当前可用量与日/月规则，不显示模型标识。
- 跟读要说明示范、重播及不录音不打分。拼音配对后不自动重复刚刚听过的词。

2026-12-27 · 首页与学习目标
- 首页主图保持固定比例。清晰图解码前显示加载提示，失败可单独重试，不放大卡片缩略图充当主图。
- 自定义备课说明按学习目标列表的实际长度计数，家长核对步骤单独标明进度。

2026-12-27 · 家庭使用全流程自查
- 公共样课和免费模板在文字额度耗尽时仍应可以直接打开。只在实际能启动 AI 备课时显示相应的发送确认。
- 连接失败不能把私有作品误显示为不存在。只读重连核对会话，不提交生成任务，未确认登录时不显示私有标题。
- 阅读单页不依赖插画加载成功。连续听仍等下一页图片解码，若中断则从失败页继续。
- 从“我的内容”进入家长核对后返回原列表。年龄筛选同时更新学科适龄数量。儿童数学答对后说明当前题的具体结论。

2026-12-27 · 课程复盘与年龄
- 均分课只对比亲手完成的盘面。每份、剩余（包括零）、验算和点读来自同一组数据。提问与是非选项对应，不确定也可以点读。
- 课程大纲、预览和课堂统一步骤进度，题面里的物品数量不能当成编号去掉。
- 年龄按站点联动，全部年龄表示不筛选。AI 创作需明确年龄，已存内容不随偏好改写。
- 可用文字额度为零时，家长页的生成操作明确禁用，保留模板、已有作品与额度查询。

2026-12-27 · 互动课进度
- 互动课是三个互动步骤和一次回顾，不称四道题。大纲、家长核对和课堂共用同一套步骤名和进度。第三步中的练习、验证和分支不再独立编号，手机也保留步骤名。

2026-12-27 · 月亮课和家庭导航
- 月亮样课的灯照小球、月相操作和选择应在同一验证页完成，继续后直接回顾。回去试试时保留原猜想和未完成的实验盘面。
- 均分课的分配者和拿盘子的朋友分清角色，线索按已完成的总数逐一比较。回顾的并列选项各自可点读，点读不改变答案。
- 年龄同步应提示首页影响并可撤销。活动计数按实际卡片过滤结果，英语每个词汇主题算一项。家长指南操作留出间距，加载中避免页脚闪现。

2026-12-27 · 课堂与果园完成反馈
- 均分题首图按题目总数显示完整物品。普通提示不展示完整答案，孩子主动检查后再公布结论。页面标题跟随当前步骤与题量，额外练习不占正式验证步号。
- 科学列表同时按主题和年龄筛选。英语主题卡末张提供完成、复习和换组。存量课的完成反馈区分做完和跳过，结果只留在当次课堂。
- 家长指南的按钮和链接独立排列。页脚会话区预留空间，账号名只在核实登录后显示。

2026-12-27 · 果园野餐
- 英语主题词卡末张点完成后停在祝贺页，显示实际进度。“再玩一次”是主按钮。复习单张后回到祝贺页，不能因连点下一张自动开新一轮。

2026-12-27 · 自适应步号与刷新
- 有独立分步练习时按五步编号，提示触发后同步更新总数、标题和进度条。月亮课合并验证的路线仍为四步。
- 练习中的算式只验算本轮新分配的余量，同时说明盘里累计总数。完整回顾按原始题量。卡片、家长核对、正式上课按明确物品数量一致展示。
- 刷新保留当前标签页的步骤、分支与已完成或跳过的环节，重新进入从头开始。不写入作答或成绩。月相通过后允许探索，回顾仍使用已通过的月相。
- 年龄按卡片范围包含所选年龄来筛选。详情页保留公共页脚，儿童课堂和阅读中不展示站长和数据管理入口。

2026-12-27 · 内容来源与备课隔离
- 旧课程和私人绘本原件不删、不覆盖，也不能直接作为成品播放。保留成人核对清单和本机导出。新书必须逐页确认当前插图版本才能进入阅读器。
- AI 备课与免费模板分别操作。额度为零明确禁用 AI，失败、超时和旧任务回包不生成替代模板。每个请求只带当前主题、目标、年龄和语言，换主题重新计算封面、标题、候选目标、大纲和课堂选项。
- AI 封面由模型返回画面元素和版式，站内受控素材合成；不另扣插画，不宣称全新绘制。无合适题库的免费主题明确为开放讨论，不编造标准答案。
- 真实模型、隔离回包和本机模板分别验收。不得用模拟回包宣称线上生成成功。

2026-12-27 · 主题与旧版清单复测
- 海底鲸鱼、海洋海龟、火箭月球、秋叶和香蕉皮防滑要按具体对象核对两种语言的图、三项目标、题目、选项和反馈。不能只看预置主题是否变化。
- 缺少匹配模板时保留输入，说明需要 AI 定制。文字额度耗尽时不能用通用讨论课代替定制。手写目标不会改变免费模板的题目。
- 卡片和旧链接不展示原提示词，按教学正文检查语言。旧版记录按组计数，保留独立原件和本机导出，不将存量记录当作核验通过的样课。

2026-12-27 · 首载、页脚与月相复测
- 首页主图加载正常时只请求一份清晰图。首图请求失败、解码失败或卡住时自动尝试备用图。两路都不可用时保留小图和手动重试。
- 页面启动和路由加载时保留页脚。家长核对、公开样课与首页使用同一组页脚入口，按登录态和额度显示。儿童正式上课和阅读继续使用简版。
- 两处月相滑杆的原生取值、读屏值、刻度高亮均为 1–8。课堂内部算法仍用 0–7。验收包括键盘逐档操作、答对后继续探索。

2026-12-27 · 自定义输入与草稿核对
- 在输入前说明免费模板范围，输入后给出匹配结果。没有匹配时不用通用封面、目标或选项代替知识内容。
- 中文自定义主题默认中文授课。显式切换授课语言时按语言分别保留手写目标。保留具体年龄或全部年龄，不能从主题猜年龄。
- 旧版原件包括直达链接默认折叠。服务器草稿只按当前浏览器做核对，其他设备可能保留原稿。导出核对清单与永久删除是独立操作。

2026-12-27 · 家庭产品 P0
- 首页优先展示一句话设计专属课、错法互动体验和学习档案。真实生成需授权、额度及监护人确认，不能用模板或演示冒充模型输出。
- 平均分要区分不等份、还有完整一轮、分掉零头。改变可以操作的教具，盘面仍由孩子调整并确认。
- 家庭 AI 课的家长核对和孩子上课按代号自动记录本机摘要，保留最近 5 次。家长核对独立标记，不计入掌握度。首页演示不写档案。只向已确认的 AI 课提交可见教学目标，不附带原始作答、档案代号或历史。
- 亲子复用和首次价值感知需由实际家庭验证，自动化检查不能代替。

家庭产品改版（替代此前仅站长可生成课程的范围）
- 家庭从首页免登录申请一节 AI 专属课。试用与站长的会话、订阅、每日课数、插画和作品分开。家庭请求另设子上限，计入本站文字月限。只有服务器明确开启且通过限额校验时才能发送。不得借用个人订阅。
- 围绕“每个孩子一节不一样的课”验收。先展示课因何改变，允许孩子自由试错，报告把可见错法变成下一题。默认本机保存，监护人可启用同站档案同步，可清除摘要。
- 按用户要求，KidBridge 不售卖课程。所有语言都不展示标价、课包、支付、续费或退款入口和文案。产品复测按普通家庭使用体验评估，移除商业化指标，不能把没有定价当成缺陷。

家庭复测整改 · 2026-12-28
- 普通家长的火箭和恐龙均分课要验证故事、操作题、提示与验算。演示和正式课堂以当前盘面为准，初始错法仅用于复盘。支持 2–20 件物品、2–4 人。
- 档案年龄、预设兴趣、均分新题独立完成情况默认只存本机。报告和 AI 确认页使用同一道新题，教学建议可取消。不得向模型发送代号、掌握情况或逐题作答。
- 家庭验收期间免登录、不限课次，失败要说明是否可重试。站长的供应商调用量不显示给家庭。正式试用策略和验收模式分开。

算术安全与家庭复测 · 2026-12-28
- 单一加减算式必须先解析、按 20 以内非负整数规则计算，再生成题面、判定和解释。模型只写情境与亲子提示。无法验算时拒绝出课，旧版未校验算术草稿只保留成人核对与导出。
- 家庭课支持 7 岁。问题提及的年龄和明确选择不同时先由家长核对，不擅自改年龄。真实课堂和家长核对进度在本机按代号分开，进度只记完成与跳过，不记作答。家庭 AI 课自动记录各阶段的错法摘要、起始策略和主动提示次数。

家庭复测 · c64cf91 后续
- 算术和钟表报告按阶段展示实际检查过的错答与程序验算值。每阶段最多保留 6 个不同错值，保留首个错值和最近的其他错值，只在本机摘要中保留。不得将具体错答上传到同步服务或模型。
- 跨设备同步由监护人在单一档案中选择开启。同站点支持最近 5 条摘要、偏好和最近上过的 1 节已审核家庭 AI 课与步骤。同步码不得进入 URL、日志、导出或截图。

家庭复测 · 6f84671 后续
- 使用“家长确认”和“开始上课”区分家长核对与孩子练习。保留旧链接与本机存档兼容。首页不显示登录或 AI 检查的闪烁提示，服务就绪前不可提交生成任务。
- 报告和档案的下一题使用同一份已验算的练习，情境随当前档案的兴趣变化。兴趣选项按当前语言去重。

家庭课复测 · 6bac21f 后续
- 同一课的大纲、家长确认、家长操作与孩子上课从同一份已验算的题目生成，区分起始题、按需分步、独立验证与课后下一题。兴趣贯穿题面。
- 数轴和十格框单独展示，首次检查答错从数轴换到十格框，保留数量。十格框中点哪个格子就改变哪个格子，再次检查不自动返回数轴。提示不替代答错检查。可主动换回另一教具。
- 首页显示 AI 备课的准备状态和就绪状态，家长填写问题不受阻塞。

家庭课复测 · c43657e 后续
- 钟表首次答错后显示可操作的 60 分钟行程条，保留当前时间。起点、半小时、终点和短针位置须对应，含跨 12 点。大纲和实际课堂说明何时跳过分步题。

家庭课复测 · 475350e 后续
- 逐题报告按实际检查计数，重复提交同一错答也计数。单独记录各题提示数、首答是否正确和完成或跳过状态。拖动和调整教具不计尝试。旧记录缺少统计时不推算，具体错值只在本机展示。
- 回顾题和下一课教学目标都要延续档案兴趣。网络响应快时直接显示 AI 可用状态，慢时才提示等待，用户操作不受阻塞。

2026-12-28 · 双站统一控件
- 中英文页面共用 Controls.jsx 和统一控件样式。下拉菜单由站点绘制，互斥选择使用单选语义，朗读、收藏和十格框保留各自的开关状态。
- 保留键盘、焦点、无障碍名称与真实表单语义。验收 375px 宽度、可滚动弹窗和弹窗内下拉菜单。
- 学科乐园、探索课堂和绘本馆共用同宽的年龄栏。全部年龄与 3–7 岁在 375px 和桌面同排，极窄时均分两行。英文档案兴趣名首字母大写，保留原有存储值。

家庭课复测 · 12feaa5 后续
- 绘本馆首推和书架按同一适龄上下限筛选。算术和钟表的首步说明是方法偏好，不判对错。
- 家庭 AI 课在大纲末尾由家长明确确认后开课，逐步预览可选。生成前的监护人同意与生成后的内容确认分开。

家庭课复测 · 7933cd0 后续
- 生成前用明确的监护人同意按钮提交。生成后直接核对大纲中的题目和答案，保留完整步骤和逐步预览入口。
- 兴趣目标与喜欢的情境分开。在档案和家庭备课时均可填写或清空，按本机代号沿用到下一课。只把家长确认的可见目标用于生成。
- 验证题有反馈时撤下上题过渡提示。钟表黄色高亮贴着指针，不延伸到表盘边缘。

2026-12-29 · 国内家庭课复测
- 国内单步减法文字题与算式共用验算规则，原题、分步题、独立验证都要用可操作的数轴和十格框，验证必须换数。未通过检查的旧稿保留给家长核对和导出。
- 选逐个拿走时从十格框开始，首次答错换教具并保留当前数量，按实际错值提示差几个、怎么改。连续检查不要反复切走十格框。
- 双站家庭课统一为两步。监护人在首页核对目标和发送说明，点击“同意并生成这一课”或“Agree and create this lesson”，生成后在大纲确认开课。

2026-12-29 · 双站家庭课深测
- 备课年龄和学科筛选不写回档案。取消档案兴趣同时撤下情境和目标，按代号区分。问题里明确的新兴趣优先。
- 生成中刷新只查原任务，保留题目、年龄和选项。确认失败后由监护人一键重试，使用新的任务号。
- 数量比较要有两组可核对的实物或数量，拼音 b/p 按送气和字形辨认。猜想选项须回应同一问题。平均分支持 2–5 份和单颗葡萄，分步后进入独立新题。
- 两站减法都使用可切换的数轴与十格框。比较钟表读数时按原题核对，保留答错后的时间线。

2026-12-29 · 双站数量比较课
- 无数量的比较问题按年龄安排起始题和独立验证，练到 5 和附近的数量。家长确认、大纲、课堂和回顾使用同一组已验算的题目，分步题明确说明进入条件。
- 答错时用所选颜色和实际数量解释原因。自动出现的一一配对和点数合计一次提示，计入逐题报告与诊断。点每块积木不重复计数。
- 积木比较课「猜一猜」与「试一试」共用同一题。首次明确选组计首答，选反立即解释两组数量和关系，自动展示配对线。每题首次自动展开配对计一次提示，每次手动提示另计。选「还不确定」、逐块点数和刷新不计。其他课的开放猜想或方法选择仍不判对错。
- 大纲按课堂步骤展示题面和按需分步的条件。报告与本机档案显示实际首答、正确组、尝试和提示，旧记录不补算。比较课自动记录当前目标，家长反馈的漏数和比较不清与课堂观察分开，保留自填兴趣目标。
- 桌面比较课并排显示题目与操作区，手机先读错因再配对。快速进入学习档案直接显示本机数据，慢加载保留反馈。

2026-12-29 · eab2bf3 双站复测后
- 家长明确说“数到 5”“5 以内”或英文同义时，数量比较课的每组、验证、回顾和下一题都遵守上限。教学目标明说逐一点数和一一对应。未给范围时沿用年龄规则。
- 比较课从大纲起按猜想、尝试、分步、验证、回顾五步标号并列出数量。独立答对后可跳过第 3 步，验证仍是第 4 步。回顾展示最后完成的题。
- 首答错误仍计入报告，首次自动打开配对仍计一次提示。孩子在两侧各点一块后才画该对连线，全部配完才可改答。配对过程不增加尝试和提示数。
- 报告预填后可用时直接同意生成。无法生成时在按钮旁解释原因，并保留输入。快速切换内容页、书架、学科或进入课堂不闪加载提示。学习档案直接展示单选项，统一复选及折叠控件，页脚版本标签与提交号之间留空格。

2026-12-29 · f46f99f 双站复测后
- 数量比较课的第 3 步按需做 1 道题，课后建议与本课题量分开。家长核对保留数量，孩子答前的题干、朗读和选项不直接给出数量。
- 桌面按可用高度放大教具。配对支持双向拖动、点选和键盘，配满才能改答。每题首次自动展开配对计 1 次，手动提示按点击计数，报告区分来源。
- 备课兴趣与建议使用统一的整行选择控件。通过本机报告再备课时沿用本课取消兴趣的选择，不改档案偏好。

2026-12-29 · f5d542d 双站复测后
- 桌面数量比较课首步按可用高度放大卡片和教具，手机保留按钮空间。家长未指定积木时，按问题措辞和明确兴趣选择故事、实物和配对动作。开场与独立验证采用不同情境。大纲、实玩、纠错和逐题报告共用已验算的物品与数量。

2026-12-29 · 3701182 双站复测后
- 英文家长描述跳数时，按给定上限练习逐一点数，没写上限时默认练到 5。“counting each one”描述点数方法。桌面首步封面要完整显示每组的所有物品，保持卡片和题目的原有比例。

2026-12-29 · 715ecae 双站复测后
- “counting objects up to 5”等英文表达沿用家长指定的点数范围。首页目标、起始题、分步题、独立验证和再练使用同一上限。取消档案兴趣后，在大纲说明本课没有使用档案兴趣，预填时保留取消选择。
- 数量比较课第 5 步回到猜想对应的第一题，取代此前回看最后一题的规则。大纲、预览、回顾图、数量、朗读和线索均以第一题为准，跳过不能算答对。
- 报告分别列出两种再练方式和对应题目，独立答对按题计数，猜想与第一次操作合计一题。档案显示能力观察、正在练和已掌握，按近期独立完成的新题说明表现，不推断整项能力。
