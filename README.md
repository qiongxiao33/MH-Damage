# MH Damage · 冰原与曙光猎人受伤对照

[访问公开站点](https://qiongxiao33.github.io/MH-Damage/) · [数据](./database.json)

首批 14 组任务，10 组怪物记录，473 条可复用招式，8 套防具，展开为 583 条判定。按近战、五耐为零、单次命中计算。数据为社区资料推算，尚未逐招实测。相同动作的多种判定不能直接相加。未涵盖持续伤害、全场机制和全部状态组合。冰缠修正仅应用于标为 ice 的冰束。每件 +5 防为可调对照值。

## 维护

GitHub Pages 从 main 根目录提供静态文件。浏览器通过 HTTP 读取 JSON，请勿直接双击 HTML。安装 Node.js 20 或更高版本后可运行以下命令，无第三方依赖。

```sh
node verify.js
node import.js example.json candidate.json
```

第二条命令示范导入村★5蛮颚龙任务，候选数据还未上线。导入器只创建新文件。检查候选文件与当前 database.json 的差异，核对来源和实际可用判定后，将候选文件替换为 database.json，运行 node verify.js 并提交。可使用 python -m http.server 8000 --bind 127.0.0.1 在项目目录预览。

- index.html 与 styles.css 负责页面结构与布局，app.js 负责检索、分页、装备设置及导出。
- engine.js 负责数据校验、关联、受伤计算及 CSV 编码。所有计算与界面分离。
- import.js 接收版本 1 的增量 JSON。自动采集器可直接输出相同格式。现阶段没有从第三方网站抓取数据的定时程序。
- baseline.json 来自迁移前的逐行结果，verify.js 校验原始 583 条的全部伤害列及 12 组状态下的致命判定数。新任务可以增加，既有数值若变化应先核查机制，不要自动覆盖基线。

## 增量格式

顶层 version 为 1，可选数组 armor、monsters、moves、quests。每条记录有稳定 id，限小写英文、数字及连字符。追加时不允许覆盖既有 id。以现有记录和 example.json 为模板。请核实来源与使用权限，使用简明中文命名并保留来源链接。

| 表 | 关键字段 |
|---|---|
| armor | game 为 world 或 rise，defense 为五件总防御。variants 表示是否展示岚龙套炼化及天衣对照列。 |
| monsters | game、name、aliases、rage、note、source。特殊个体可以使用独立编号。 |
| moves | monster 外键，name、raw、element、value。可选 minRank、mode（angry 或 calm）、ice、status。无属性分量标作“无”。普通任务和怪异任务的状态不同，应分开记录并通过适用清单选择。 |
| quests | label、title、rank（下上大师分别为 1、2、3）、phase（story 或 end）、armor 和 targets。 |
| targets | 每个目标含 monster、attack、source。可选 multi 多目标倍率、normal 怪异普通档倍率、role、level、include 和 exclude 招式编号数组。先过滤等级，再应用白名单与排除项。 |

新增怪物时先核对专属动作、怒态、属性分量和招式适用条件。怪异调查按等级、目标数与目标身份产生任务记录，避免复制招式。网页每页 16 组目标，导出覆盖全部筛选结果。
