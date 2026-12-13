import type { NationId } from "../../nations/types";
import type { HeroId } from "../types";

/** Each decision leads to a different assignment. A missing lead removes a
 * shortcut, never the assignment. The target counts growth since assignment. */
export interface Assignment {
  headline: string;
  description: string;
  lead: HeroId;
  /** null follows the original capital, including its name in older saves. */
  city: string | null;
  measure: "works" | "levels" | "science" | "ports" | "ships" | "links";
  target: number;
}

interface Chronicle {
  title: string;
  intro: string;
  trait: string;
  lead: HeroId;
  partner: NationId;
  opening: string;
  openingGoal: string;
  decisions: [string, string][];
  investigations: [Assignment, Assignment];
  responses: [Assignment, Assignment];
  relief: Pick<Assignment, "description" | "measure" | "target">;
  endings: [string, string];
}

export const CAMPAIGNS: Record<NationId, Chronicle> = {
  imperia: {
    title: "迟到的诏令",
    intro: "帝国掌握大台港和南方粮道，帝都的诏令却常常迟到。",
    trait: "层层转呈 · 每 2 城每回合耗费 1 星，最多 12 星。",
    lead: "myoukin",
    partner: "rina",
    opening: "华氏府邸连夜送来两封潮报。开港令还在路上，退潮预报已到。观测所请求查阅原件。",
    openingGoal: "决定谁能查阅潮报",
    decisions: [
      ["向各省公开潮报", "仍由内廷裁定"],
      ["与千华互校港钟", "收回调度权"],
      ["准许港口联署", "裁撤转呈衙署"],
    ],
    investigations: [
      { headline: "港钟快了七分", description: "大台的值班簿上，同一条船靠岸了两次。调度科想在其他港区复核这段记录。", lead: "yuqian", city: "大台", measure: "works", target: 3 },
      { headline: "关口的第二道令", description: "漠海守关人收到两份相反的批文，急需打通嘉原、漠海通往帝都的驿道。", lead: "batu", city: "漠海", measure: "links", target: 2 },
    ],
    responses: [
      { headline: "两岸同刻", description: "千华以船只过灯塔的时刻记潮。大台提议让各港互查记录，对齐两套历法。", lead: "linling", city: "大台", measure: "ports", target: 2 },
      { headline: "绯红大会的样机", description: "研究所想用巡检机记录故障时刻。帝都决定先在各区试用，再定潮报签发人。", lead: "tangxu", city: null, measure: "levels", target: 4 },
    ],
    relief: { description: "航路失序，华氏府邸提议把两封潮报的副本分别留给内陆各站。", measure: "links", target: 2 },
    endings: ["地方港务厅获准直接签发潮报，帝都留存原件。", "驿道沿线撤去三道用印手续，帝都得以减轻各省的转呈负担。"],
  },
  determia: {
    title: "误差以外",
    intro: "狄忒弥亚靠计算核心调度日常事务。百余人同时感到震颤，仪器读数为零。",
    trait: "精密排程 · 4 城以内每回合 +2 星，5 城起 +1 星。",
    lead: "sera",
    partner: "nosta",
    opening: "那一分钟的读数全是零。校验员把居民证词夹进手册，研究院只来得及重算一次。",
    openingGoal: "选定异常读数的核验方式",
    decisions: [
      ["公开异常样本", "依照旧表复算"],
      ["请丰化独立复核", "启用本地备份"],
      ["承认双重记录", "重订误差上限"],
    ],
    investigations: [
      { headline: "怀表慢了一拍", description: "研究组找出一份来自丰化的旧记录。机械怀表的误差，恰好与这次人群的感受吻合。", lead: "eugene", city: "定衡", measure: "science", target: 2 },
      { headline: "没有坏掉的表", description: "复算仍是零。校验员提议比对各处交班簿，找出舍去的尾数。", lead: "sera", city: "定衡", measure: "works", target: 3 },
    ],
    responses: [
      { headline: "附在总表后的纸页", description: "各城的观测结果有出入。新表要为居民口述留出一页空白。", lead: "sera", city: "定衡", measure: "levels", target: 3 },
      { headline: "断讯的一夜", description: "研究院计划让公共系统在断开核心的一夜里独立工作。各区需要各自保管记录。", lead: "eugene", city: "定衡", measure: "works", target: 4 },
    ],
    relief: { description: "海上传来的钟讯迟迟未到，研究院开始研制独立计时器。", measure: "science", target: 2 },
    endings: ["系统保留了“尚无法归类”一栏，原始报告可供各地查阅。", "每座测站都保留最后一次可信读数，静默的时段也有了记录。"],
  },
  nosta: {
    title: "空站仍在报时",
    intro: "丰化沿用旧人口表拨付校务和车站经费。北江自治市要求兑现独立时的承诺。",
    trait: "旧日福利 · 保有丰化每回合 +1 星。第二章起，议案通过前空站补贴每回合 −2 星。",
    lead: "eirin",
    partner: "determia",
    opening: "档案馆藏着一张从未剪过的月票。持票人的街区早已拆除，市政厅仍按原班次全额拨款。",
    openingGoal: "决定旧线补贴的去留",
    decisions: [
      ["公布实地走访册", "续发旧线补贴"],
      ["向定衡开放档案", "委托自治市接管"],
      ["互认异地车票", "签署北江新约"],
    ],
    investigations: [
      { headline: "缺了门牌的住户", description: "几户人家搬离了郊区，仍要搭末班车回去看诊。新社区需要承担旧站的一部分服务。", lead: "eirin", city: "丰化", measure: "levels", target: 3 },
      { headline: "末班车的去处", description: "自治市同意保留末班车，但希望空置站房能开设托儿所与面包房。", lead: "eirin", city: "丰化", measure: "works", target: 3 },
    ],
    responses: [
      { headline: "两本户籍簿", description: "同一户人家在两处登记，孩子却在两地都领不到车票。法政学院提议试行跨境登记。", lead: "eirin", city: "丰化", measure: "science", target: 3 },
      { headline: "由谁来守站", description: "北江各市愿轮流值夜。市政厅要按沿线常住居民人数排班。", lead: "eirin", city: "丰化", measure: "levels", target: 4 },
    ],
    relief: { description: "海运中断的消息传来，旧站房可以临时接纳滞留旅客。", measure: "works", target: 3 },
    endings: ["丰化的第一张异地月票上，盖着两个市政厅的印章。", "最后一班车照常开出。站房钥匙由沿线居民轮流保管。"],
  },
  ida: {
    title: "群岛的最后一轨",
    intro: "渡轮的汽笛与岛上的风雨编成了合奏。唱片传到春州，绯川保存原谱的工坊却要关门了。",
    trait: "灵感浪潮 · 奇数回合 +3 星，偶数回合 −1 星。",
    lead: "mira",
    partner: "imperia",
    opening: "米拉带回最后一卷打孔纸带。它还能再演奏一次，也可以拆开卷轴，让各岛乐手照着复制。",
    openingGoal: "安排最后一卷纸带的用途",
    decisions: [
      ["公开原谱与纸带程序", "筹办渡轮巡演"],
      ["向春州寄出副本", "留在群岛巡回"],
      ["共建开放曲库", "设立岛民工坊"],
    ],
    investigations: [
      { headline: "给纸带留一份副本", description: "学生们想保留那几声汽笛。各岛需要能按原孔距刻录纸带的工坊。", lead: "mira", city: "绯川", measure: "works", target: 3 },
      { headline: "把舞台搬到海上", description: "船长愿意在渡轮靠岸时为乐手让出前甲板。巡演还缺几条能带人往返的船。", lead: "mira", city: "绯川", measure: "ships", target: 2 },
    ],
    responses: [
      { headline: "来自春州的回声", description: "春州的机芯比绯川快了半拍，汽笛盖过了收尾的和声。米拉想让同一卷纸带能在不同机芯上演奏。", lead: "mira", city: "绯川", measure: "science", target: 3 },
      { headline: "谢幕之后", description: "巡演散场时，几个岛的听众想学着自己办下一场。常设工坊需要开放新的码头。", lead: "mira", city: "绯川", measure: "ports", target: 2 },
    ],
    relief: { description: "海缆信号断续，船家答应替岛民捎带录音。", measure: "ships", target: 2 },
    endings: ["群岛合奏第一次由从未见过原作者的人完整演奏。", "绯川的老工坊关门后，码头工坊的灯依旧亮着。"],
  },
  rina: {
    title: "地图之外的航路",
    intro: "千华新版海图略去几段旧水道。船家仍循着海风和口传地名领航。",
    trait: "海上往来 · 每个和约或使馆伙伴每回合 +1 星，最多 2 星。孤立时 −1 星。",
    lead: "mio",
    partner: "imperia",
    opening: "沿岸老人说，地图上那片空白有七个名字。测绘队在旧航海志里只找到其中两个。",
    openingGoal: "选定旧水道的测绘方式",
    decisions: [
      ["公开征集地名", "派船实测海岸"],
      ["与大台对照海图", "保留地方图志"],
      ["互认沿岸地名", "刊行千华海图"],
    ],
    investigations: [
      { headline: "七个名字", description: "几处地名随季风更换。调查队打算让每座码头都能单独校订出港记录。", lead: "mio", city: "千华", measure: "ports", target: 2 },
      { headline: "逆流而行", description: "千华的船家要等风向改变后再走一遍旧道，来回记录潮位与礁石的位置。", lead: "mio", city: "千华", measure: "ships", target: 2 },
    ],
    responses: [
      { headline: "一条海峡，两处起点", description: "大台与千华从相反方向标记海峡。测绘队要为海外船员校准换算方法。", lead: "mio", city: "千华", measure: "science", target: 3 },
      { headline: "岸边的注脚", description: "各地保留自己的图例。千华大学愿把沿岸的手稿整理成一套供旅人借阅的图志。", lead: "mio", city: "千华", measure: "works", target: 4 },
    ],
    relief: { description: "外海风讯骤然中断，测绘队改从沿岸码头逐段校图。", measure: "ports", target: 2 },
    endings: ["海图沿用旧名，也标出了每个名字适用的季节。", "千华的图志为每片海岸保留了自己的图例。"],
  },
};
