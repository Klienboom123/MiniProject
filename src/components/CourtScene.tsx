// Module 5: Court Scene UI - Full multi-segment script system
// Supports: court_00_opening through court_07, two endings, and final choice A/B.
// Each segment has speaker, emotion, and line. Advances with click/key/E.
// Locks all game input during display.

import { useCallback, useEffect, useMemo, useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CourtLine {
  speaker: string;
  emotion: string;
  line: string;
  isStage?: boolean; // stage directions (shown differently)
}

export type CourtSegmentId =
  | "court_00_opening"
  | "court_01_liying_testimony"
  | "court_02_security_route"
  | "court_03_housekeeper_keyring"
  | "court_04_cook_kitchen"
  | "court_05_liying_diaries"
  | "court_07_password_and_shoes"
  | "court_end_01_steal_shoes"
  | "court_end_02_kill_liqing"
  | "court_final_choice_tell_truth"
  | "court_final_choice_silence"
  | "court_failure_generic"
  | "court_failure_monologue"
  | "court_failure_liying_statement";

// ---------------------------------------------------------------------------
// Full court scripts
// ---------------------------------------------------------------------------

const COURT_SCRIPTS: Record<CourtSegmentId, CourtLine[]> = {
  court_00_opening: [
    { speaker: "系统", emotion: "压抑", line: "法庭里的空气沉闷而干燥，日光灯嗡嗡作响，旁听席上偶尔传来椅子挪动的声音。", isStage: true },
    { speaker: "主角内心", emotion: "紧绷", line: "电视上的法庭和现实中的法庭完全不一样。站在这里时，四面八方的视线像细针一样扎在我身上。" },
    { speaker: "系统", emotion: "冷静", line: "法官翻开案卷，纸张摩擦的声音在安静的法庭里格外清晰。", isStage: true },
    { speaker: "主角内心", emotion: "自嘲", line: "法官确认我的姓名、年龄、住址和职业状况。失业，中年，独居，无固定收入。每一个词都像提前钉好的钉子。" },
    { speaker: "法官", emotion: "平稳", line: "被告人张××，你是否确认，2026 年 6 月 21 日夜间，你曾尾随李××至其住所附近，并在未获许可的情况下进入李家宅邸？" },
    { speaker: "主角内心", emotion: "恍惚", line: "我张了张嘴。雨衣的触感像幻觉一样贴在皮肤上。那天晚上，我确实翻过了围墙，也确实走进了那栋房子。" },
    { speaker: "主角", emotion: "低声", line: "我确认。" },
    { speaker: "系统", emotion: "定格", line: "法槌落下，声音不大，却像一把钥匙转动了某道锁。整个法庭安静了一瞬。", isStage: true },
    { speaker: "主角内心", emotion: "低沉", line: "审判开始了。而我还没有想清楚，自己究竟是从什么时候开始成为被审判的人。" },
  ],

  court_01_liying_testimony: [
    { speaker: "系统", emotion: "安静", line: "李颖走上证人席坐下，双手放在膝上，目光垂落，始终没有看向被告席的方向。", isStage: true },
    { speaker: "法官", emotion: "询问", line: "证人李颖，请你陈述案发前是否认识被告人。" },
    { speaker: "李颖", emotion: "克制", line: "我不认识他。案发前，我也从来没有发现过他的存在。" },
    { speaker: "李颖", emotion: "不安", line: "直到警方调取学校门口和附近道路的监控，我才知道自己在 6 月 21 日放学后曾被一个陌生男人尾随。" },
    { speaker: "法官", emotion: "追问", line: "也就是说，案发当晚你并没有发现有人跟踪或进入宅邸？" },
    { speaker: "李颖", emotion: "确认", line: "没有。我那天什么都不知道。警察告诉我之前，我甚至不知道家里进过外人。" },
    { speaker: "系统", emotion: "证物展示", line: "法庭侧面的显示屏亮起，播放学校门口和沿途道路的监控截图。画面中一个穿宽大雨衣的身影低着头，混在人群边缘。", isStage: true },
    { speaker: "主角内心", emotion: "羞惭", line: "画面很模糊，但我还是一眼认出了自己。原来即使她没有看见我，我也早就越过了不该越过的距离。" },
  ],

  court_02_security_route: [
    { speaker: "法官", emotion: "询问", line: "请说明李家宅邸当晚的门禁情况。" },
    { speaker: "保安", emotion: "简短", line: "李家宅邸夜间会关闭正门，部分房间上锁。我从晚上 12 点开始，每隔一小时巡逻一次。" },
    { speaker: "保安", emotion: "例行公事", line: "巡逻路线包括南侧次卧、客厅、内部走廊、外厅、厨房、餐厅和几条主要走廊。" },
    { speaker: "法官", emotion: "追问", line: "是否所有房间都由你负责检查？" },
    { speaker: "保安", emotion: "确认", line: "不是。李青先生和李颖小姐的卧室不在我的权限内。李青先生的房间需要单独钥匙。" },
    { speaker: "主角内心", emotion: "恍然", line: "我听着那些房间名被一个个念出来，像听见宅邸的地图在法庭上展开。" },
    { speaker: "主角内心", emotion: "后怕", line: "原来那天晚上我以为自己躲过的是一个人，其实躲过的是一套早就写好的路线。" },
  ],

  court_03_housekeeper_keyring: [
    { speaker: "法官", emotion: "询问", line: "证人张×，案发当晚你是否发现宅邸内有异常？" },
    { speaker: "管家", emotion: "紧张", line: "我夜里有起夜的习惯，通常会经过走廊 2 和卫生间。" },
    { speaker: "管家", emotion: "犹豫", line: "那天晚上，我似乎听见过很轻的脚步声。但宅邸里太安静了，安静到任何一点声音都像自己的错觉。" },
    { speaker: "法官", emotion: "询问", line: "宅邸钥匙通常由谁保管？" },
    { speaker: "管家", emotion: "确认", line: "由我保管。一串常用钥匙放在管家卧室里，但储物间钥匙偶尔会被借用。" },
    { speaker: "管家", emotion: "补充", line: "家里地方太大，钥匙也多，有时候需要看地图确认。" },
    { speaker: "法官", emotion: "追问", line: "地图通常放在哪里？" },
    { speaker: "管家", emotion: "迟疑", line: "旧地图曾经放在床头柜附近。后来宅邸房间调整，有些区域没有及时更新。" },
    { speaker: "系统", emotion: "暗示", line: "管家说到「没有及时更新」时停顿了一下，目光不自觉地飘向保安坐着的方向。", isStage: true },
  ],

  court_04_cook_kitchen: [
    { speaker: "法官", emotion: "询问", line: "证人陈××，案发当晚厨房区域是否有异常？" },
    { speaker: "厨师", emotion: "谨慎", line: "我睡得很浅。宅邸里的厨房设备都有固定规矩，尤其是烤箱。" },
    { speaker: "厨师", emotion: "说明", line: "夜间不能随便使用高温档，因为蜂鸣器和排风扇的声音会传到走廊，保安也会被引过去。" },
    { speaker: "法官", emotion: "询问", line: "刀具如何保管？" },
    { speaker: "厨师", emotion: "确认", line: "刀柜平时上锁。钥匙在我的卧室里。" },
    { speaker: "厨师", emotion: "补充", line: "只有李总偶尔亲自下厨，或者我需要备菜时，才会打开刀柜。" },
    { speaker: "法官", emotion: "追问", line: "你是否曾经写过一张给李青的纸条？" },
    { speaker: "厨师", emotion: "点头", line: "是。那只是提醒李总，如果要用刀柜钥匙，可以去我的卧室拿；如果不会用烤箱，可以看厨房旁边的说明。" },
    { speaker: "主角内心", emotion: "低沉", line: "很多线索并不是藏起来的。它们只是被放在一个正常人不会半夜闯进去看的地方。" },
  ],

  court_05_liying_diaries: [
    { speaker: "法官", emotion: "询问", line: "证人李颖，警方在你的房间中发现了两类笔迹和内容不同的日记材料。请你说明。" },
    { speaker: "李颖", emotion: "沉默后开口", line: "桌上的日记是给父亲看的。里面写的都是他希望看到的内容。" },
    { speaker: "李颖", emotion: "克制", line: "生日、衣服、父亲的关心、一个外人眼里完整而体面的家庭。" },
    { speaker: "李颖", emotion: "压低声音", line: "真正的日记被我藏了起来，因为有些话不能被父亲看到。" },
    { speaker: "法官", emotion: "追问", line: "为什么不能被看到？" },
    { speaker: "李颖", emotion: "很轻", line: "父亲最近对我太好了，好得让人害怕。" },
    { speaker: "李颖", emotion: "不安", line: "他会问我学校的事，问我吃了什么，甚至问一些我不想回答的问题。" },
    { speaker: "李颖", emotion: "迷茫", line: "我知道别人都会说他是好父亲，所以我更不知道该向谁求救。" },
    { speaker: "主角内心", emotion: "压抑", line: "法庭里很安静。我低着头，突然想起那个房间里被揉碎的纸团，想起红色地毯的绒毛。" },
    { speaker: "主角内心", emotion: "低声", line: "有些秘密会被藏在另一个秘密后面。" },
  ],

  court_07_password_and_shoes: [
    { speaker: "法官", emotion: "询问", line: "警方在南侧次卧发现的保险箱，是否属于李颖本人？" },
    { speaker: "李颖", emotion: "摇头", line: "不是。那是母亲留下的东西。" },
    { speaker: "李颖", emotion: "怀念", line: "密码不是父亲设的，也不是我随便想的。那串数字来自我和母亲最珍贵的一天。" },
    { speaker: "李颖", emotion: "温柔但难过", line: "我记得妈妈带我去买第一双帆布鞋，记得那天妈妈笑得很开心。" },
    { speaker: "法官", emotion: "询问", line: "那双鞋为什么后来被藏起来？" },
    { speaker: "李颖", emotion: "低声", line: "爸爸不喜欢。他说帆布鞋不入流。" },
    { speaker: "李颖", emotion: "坚定", line: "可那是妈妈留给我的东西。我不想让他看见，也不想丢掉。" },
    { speaker: "主角内心", emotion: "后悔", line: "我坐在被告席上，终于明白那双鞋不是我的锚点。" },
    { speaker: "主角内心", emotion: "低沉", line: "它原本属于另一对快要被拆散的母女，而我从一开始就不该把自己的目光钉在它上面。" },
  ],

  court_end_01_steal_shoes: [
    { speaker: "系统", emotion: "冷静", line: "法庭重新安静下来。李青坐在证人席上，深色西装笔挺，双手交叠放在桌面。", isStage: true },
    { speaker: "李青", emotion: "平稳", line: "当晚家中门窗原本都已检查过，外人没有进入许可。" },
    { speaker: "李青", emotion: "平稳", line: "保安巡逻后发现部分门锁状态异常；南侧次卧有被翻找的痕迹；女儿母亲留下的异色帆布鞋不见了。" },
    { speaker: "系统", emotion: "快速证词蒙太奇", line: "证人们轮流走上证人席：李颖低着头，保安站得笔直，厨师搓着手指，管家攥着手帕。", isStage: true },
    { speaker: "李颖", emotion: "克制", line: "那双鞋属于我，是母亲留下的重要遗物。" },
    { speaker: "保安", emotion: "确认", line: "宅邸外墙和阳台边缘有攀爬痕迹。" },
    { speaker: "厨师", emotion: "确认", line: "厨房区域曾有人接近，但刀柜没有造成伤害结果。" },
    { speaker: "管家", emotion: "确认", line: "南侧次卧保险箱被打开，合影和照片位置被弄乱，只有那双鞋被拿走。" },
    { speaker: "主角内心", emotion: "紧张", line: "法官终于看向我。那目光不像愤怒，更像一把尺子，要把我从头到脚量成一个准确的罪名。" },
    { speaker: "法官", emotion: "宣读", line: "被告人张××，根据现有证据，你于 2026 年 6 月 21 日夜间跟踪李××至其住所，并在未获许可的情况下翻越围墙、攀爬阳台，非法进入他人住宅。" },
    { speaker: "法官", emotion: "宣读", line: "进入住宅后，你避开宅邸内人员巡逻，擅自搜查多个房间，打开南侧次卧保险箱，取走李××所有的异色帆布鞋一双。" },
    { speaker: "法官", emotion: "宣读", line: "以上行为构成非法侵入住宅罪、盗窃罪。你是否承认？" },
    { speaker: "主角", emotion: "低声", line: "我承认。" },
    { speaker: "法官", emotion: "宣读证据", line: "证据包括：学校门口和沿途监控、宅邸外墙攀爬痕迹、阳台泥水脚印、南侧次卧保险箱指纹，以及在被告人出租屋中搜出的异色帆布鞋。" },
    { speaker: "主角内心", emotion: "悔意", line: "我不是杀人犯。至少在这个晚上不是。" },
    { speaker: "主角内心", emotion: "清醒", line: "可当法官念出「非法侵入」和「盗窃」时，我忽然意识到，这并没有让我显得清白多少。" },
    { speaker: "主角内心", emotion: "低沉", line: "我确实越过了那道门，越过了那个女孩的生活，只为了把她母亲留给她的东西据为己有。" },
  ],

  court_end_02_kill_liqing: [
    { speaker: "系统", emotion: "沉重", line: "李颖坐在证人席上，脸色苍白，双手紧紧攥在一起。法庭里的空调嗡嗡作响。", isStage: true },
    { speaker: "李颖", emotion: "苍白", line: "我那天夜里一直没有发现家中进过外人，也没有见过他。" },
    { speaker: "李颖", emotion: "空洞", line: "警方到来之后，我才被告知父亲已经死亡，死亡地点在主卧附近。" },
    { speaker: "李颖", emotion: "克制", line: "我能证明的不是他的行踪，而是那天晚上父亲、房间和那双鞋原本应有的位置。" },
    { speaker: "保安", emotion: "确认", line: "我听见异常声响后赶往走廊，看见主卧附近的门被打开，地上有血迹，被告人正从现场逃离。" },
    { speaker: "保安", emotion: "确认", line: "我追过去时，他手里仍然握着刀。" },
    { speaker: "厨师", emotion: "确认", line: "那把刀来自宅邸厨房的刀柜。刀柜原本上锁，钥匙在我的卧室。" },
    { speaker: "管家", emotion: "确认", line: "案发前后，李青卧室、书房、南侧次卧都被人翻动过。" },
    { speaker: "保安", emotion: "回避", line: "至于张晓红相关物品，我只是执行李青先生此前留下的私人指令。警方到场时，已经没有可提交法庭的实物。" },
    { speaker: "系统", emotion: "冰冷", line: "法官翻过一页案卷，纸张摩擦的声音在寂静中格外刺耳，像指甲划过桌面。", isStage: true },
    { speaker: "法官", emotion: "宣读", line: "被告人张××，根据现有证据，你于 2026 年 6 月 21 日夜间跟踪李××至其住所，并在未获许可的情况下翻越围墙、攀爬阳台，非法进入他人住宅。" },
    { speaker: "法官", emotion: "宣读", line: "进入住宅后，你避开巡逻人员，搜查多个房间，取得厨房刀柜钥匙并打开刀柜，持刀接近被害人李青。随后，你用刀刺向李青，造成其死亡。" },
    { speaker: "法官", emotion: "宣读", line: "以上行为构成非法侵入住宅罪、故意杀人罪。你是否承认？" },
    { speaker: "主角内心", emotion: "痛苦", line: "我想起那封没有出现在证物袋里的遗书。这里没有人问我为什么停不下来。法庭只问我是否承认我做过的事。" },
    { speaker: "主角", emotion: "低声", line: "我承认。" },
    { speaker: "法官", emotion: "宣读证据", line: "证据包括：尾随李颖的监控记录、宅邸外墙与阳台攀爬痕迹、李青卧室附近血迹、厨师卧室和刀柜上的指纹、凶器刀刃上的李青 DNA，以及刀柄上的被告人 DNA。" },
    { speaker: "主角内心", emotion: "清醒", line: "我没有为自己辩解。那把刀是我拿的，血也是我留下的。" },
    { speaker: "主角内心", emotion: "压抑", line: "我杀死了一个恶人，可这句话在法庭上没有任何重量。它落不到天平上，只会落回我自己手里，变成另一把刀。" },
    { speaker: "主角内心", emotion: "明悟", line: "我终于明白自己那天夜里并不是鬼魂。鬼魂不会偷走一双鞋，也不会杀死一个人。只有活人才会犯罪，只有活人才需要接受审判。" },
    { speaker: "法官", emotion: "停顿后询问", line: "被告人张××，在法庭作出最终判决前，你是否还有最后陈述？" },
    { speaker: "系统", emotion: "选择前停顿", line: "旁听席沉默，有人屏住了呼吸。李颖坐在证人席边缘，双手交叠放在膝上，目光落在地面某处。", isStage: true },
  ],

  court_final_choice_tell_truth: [
    { speaker: "主角", emotion: "缓慢", line: "我在李青的卧室里见过一封遗书。" },
    { speaker: "系统", emotion: "骚动", line: "旁听席传来低声议论，椅子吱呀作响。法官举起法槌敲了一下，声音干脆利落。", isStage: true },
    { speaker: "法官", emotion: "警告", line: "被告人，你只能陈述与本案有关且有证据支持的事实。" },
    { speaker: "主角", emotion: "坚持", line: "张晓红不是外人以为的那样离开这个家的。" },
    { speaker: "主角", emotion: "陈述", line: "她曾经被李青困在这栋宅邸里，被收走自由，被切断朋友和亲人的联系。" },
    { speaker: "主角", emotion: "陈述", line: "她生下李颖不是因为幸福，而是因为李青承诺，只要她把孩子养到三岁就放她走。" },
    { speaker: "主角", emotion: "压抑", line: "后来李青违背了承诺，还用女儿威胁她。她留下遗书，说自己的死全是李青一手造成的。" },
    { speaker: "主角", emotion: "激动但克制", line: "李青没有停下。他把妻子当成自己的东西，妻子死后，又开始把女儿当成下一个东西。" },
    { speaker: "主角", emotion: "陈述", line: "他让所有人在生日宴后离开宅邸，只留下自己和李颖。他准备了不该由父亲准备的衣服，写下不该由父亲写给女儿的日记。" },
    { speaker: "主角", emotion: "坚定", line: "他不是一个被陌生人无故杀死的好父亲。他只是来不及把同样的笼子关到李颖身上。" },
    { speaker: "检方", emotion: "打断", line: "异议。以上陈述没有实物证据支持。" },
    { speaker: "法官", emotion: "提醒", line: "这些陈述无法作为减轻或免除刑事责任的依据。" },
    { speaker: "主角", emotion: "平静", line: "我知道。" },
    { speaker: "主角", emotion: "坦白", line: "我不是在为自己求情。我非法进入她家，翻过她的房间，拿走她母亲留下的鞋，最后杀死了她的父亲。判我什么，我都认。" },
    { speaker: "主角", emotion: "请求", line: "可是如果有一天李颖想知道，为什么一个陌生人会在那天晚上拿起刀，请你们至少把我今天说过的话留在记录里。" },
    { speaker: "主角", emotion: "低声", line: "哪怕它只是一个杀人犯的胡言乱语，哪怕它永远不能成为证据。" },
    { speaker: "系统", emotion: "细微变化", line: "李颖缓缓抬起头，第一次正视被告席上的人。她的眼神里没有感谢、原谅或恨，只有茫然。", isStage: true },
    { speaker: "主角内心", emotion: "复杂", line: "也许她不会相信我。也许她会把这些话当成噩梦的一部分。" },
    { speaker: "主角内心", emotion: "微弱希望", line: "但也许很多年以后，当她再次想起母亲的日记、那双异色帆布鞋和生日那天父亲异常温柔的笑，她会知道自己曾经不是无缘无故地害怕。" },
    { speaker: "法官", emotion: "宣判", line: "故意杀人罪，非法侵入住宅罪，数罪并罚。" },
    { speaker: "主角内心", emotion: "结尾", line: "判决没有因为我的陈述改变一个字。法槌落下时，它仍然把我关起来，却好像也在很远的地方，替另一个人敲开了一道细小的裂缝。" },
  ],

  court_final_choice_silence: [
    { speaker: "系统", emotion: "静止", line: "被告席上的人抬起眼看了一眼证人席的方向，又慢慢低下头去。法庭里只剩空调的嗡鸣。", isStage: true },
    { speaker: "主角", emotion: "很轻", line: "没有。" },
    { speaker: "主角内心", emotion: "空洞", line: "这两个字比我想象中更轻。它们轻轻落在地上，没有惊动任何人。" },
    { speaker: "系统", emotion: "冷漠", line: "法官点头，书记员的笔尖继续在纸上移动，检方合上文件夹，旁听席后排有人轻轻吐了口气。", isStage: true },
    { speaker: "主角内心", emotion: "自嘲", line: "这个世界似乎更愿意接受一个简单的故事：一个尾随女高中生的中年男人潜入豪宅，偷窃，行凶，然后被法律审判。" },
    { speaker: "主角内心", emotion: "犹豫", line: "这样也许更好。至少李颖不用在父亲死后，又从一个陌生杀人犯嘴里听见母亲的另一种死亡。" },
    { speaker: "主角内心", emotion: "沉重", line: "至少她还能把过去留在自己能承受的形状里。哪怕那个形状是假的，哪怕那里面有一间永远上锁的房间。" },
    { speaker: "法官", emotion: "宣判", line: "故意杀人罪，非法侵入住宅罪，数罪并罚。" },
    { speaker: "主角内心", emotion: "结尾", line: "每一个字都准确地落在我身上。我没有抬头，也没有再看李颖。" },
    { speaker: "主角内心", emotion: "悔意", line: "因为我知道，我带走的不只是李青的命，也可能是她知道真相的最后一次机会。" },
    { speaker: "主角内心", emotion: "最终", line: "法槌落下时，我想起那双异色帆布鞋。它原本应该带她走向很远的地方，而我到最后，连一句能把路指给她看的话都没有留下。" },
  ],

  // Generic failure court segment (used when no specific trigger matches)
  court_failure_generic: [
    { speaker: "系统", emotion: "压抑", line: "日光灯的白光刺眼，法庭里的空气闷得让人喘不过气。", isStage: true },
    { speaker: "主角内心", emotion: "紧绷", line: "证人说，宅邸当晚有异常声响。" },
    { speaker: "保安", emotion: "确认", line: "我在巡逻中发现了不该出现的脚印和被打开的门锁。" },
    { speaker: "主角内心", emotion: "低沉", line: "你再次站在法庭中央。审判还在继续。" },
    { speaker: "系统", emotion: "过渡", line: "法庭的声音渐渐远去，黑暗重新笼罩。回到那个夜晚。", isStage: true },
  ],

  // Protagonist inner monologue - triggers on any discovery (no special condition)
  court_failure_monologue: [
    { speaker: "系统", emotion: "沉闷", line: "被告席上方的日光灯微微闪烁，法庭里弥漫着陈旧纸张和消毒水混合的气味。周围的声音像隔了一层水。", isStage: true },
    { speaker: "主角内心", emotion: "麻木", line: "一个月前，我被公司开除了。那年我三十五岁。" },
    { speaker: "主角内心", emotion: "空洞", line: "这一个月以来我浑浑噩噩，没有重新开始的力气，也没有到此为止的勇气。" },
    { speaker: "主角内心", emotion: "执念", line: "没有了工作，我仅有的寄托是一双鞋。一双两面异色的帆布鞋。那双鞋的主人，是一个正值青春年华的十八岁少女。" },
    { speaker: "系统", emotion: "恍惚", line: "法庭的轮廓变得模糊，像是被什么东西覆盖了一层薄雾。远处传来操场上隐约的喧闹声。", isStage: true },
    { speaker: "主角内心", emotion: "怀念", line: "公司附近有一所高中，每天都能听到操场上的声音。每次看着那些学生，脑海里就会不断闪过曾经的校园时光，尽管已经过了将近二十年。" },
    { speaker: "主角内心", emotion: "困惑", line: "我怎么也想不起她的样子。我只记得那双鞋，那双鞋似乎不沾染一点灰尘和污垢，永远干净漂亮。" },
    { speaker: "主角内心", emotion: "自嘲", line: "我的记忆开始衰退，反应也变慢了许多。跟不上同事的思路，看不懂 AI 写的代码。被辞退也是理所应当。" },
    { speaker: "主角内心", emotion: "疲惫", line: "每天两点一线的工作使我丧失了普通人的敏锐度。如果没有工作填补，我的生活就像没有水泥的楼房，摇摇欲坠。" },
    { speaker: "系统", emotion: "回忆", line: "清晨的阳光从记忆深处浮现，地铁站台上人群匆匆走过，鞋面上的亮片在晨光中一闪一闪。", isStage: true },
    { speaker: "主角内心", emotion: "沉浸", line: "那双鞋和工作几乎同时进入我的生活。每天上班路上，它会如同约定好一般悄悄进入我的视野。" },
    { speaker: "主角内心", emotion: "依赖", line: "为了能跟这双鞋一起走一段路，我每天都搭乘同一时间的地铁。这再普通不过的一双鞋，成了我一天中的锚点。" },
    { speaker: "主角内心", emotion: "病态", line: "如果我看不到这双鞋，都会觉得缺了点什么，这天过得并不完整。" },
    { speaker: "主角内心", emotion: "绝望", line: "失业后我在家里躺了一个月，足不出户。我没有家庭，父母也在不久前相继去世。" },
    { speaker: "主角内心", emotion: "平静", line: "麻痹之后我意识到自己没有活下去的理由。于是我决定去死。" },
    { speaker: "主角内心", emotion: "冷漠", line: "我把自己清洗干净，用一件宽大的雨衣包裹住自己。我决定偷偷进入公司所在大厦的天台，从上面跳下去，作为我对这个社会的一次小小报复。" },
    { speaker: "系统", emotion: "嘈杂", line: "学校的下课铃声响起，少年们的笑声和脚步声从四面八方涌来，带着青春期特有的、几乎傲慢的蓬勃朝气。", isStage: true },
    { speaker: "主角内心", emotion: "脆弱", line: "我到达公司楼下时正好是放学时间。学生们成群结伴地从我身边穿过，我只能把雨衣收紧，保护我已经支离破碎的内心。" },
    { speaker: "主角内心", emotion: "恍惚", line: "于是那双鞋出现在我的视野中。啪嗒，啪嗒，轻盈的踏步声从耳边传来。回过神来，我的身体已经自顾跟了上去。" },
    { speaker: "主角内心", emotion: "迷失", line: "我还活着么？也许我的身体已经从那几百米的高楼上掉了下去，只是我的灵魂在追赶这双鞋子。" },
    { speaker: "主角内心", emotion: "自欺", line: "就这样想吧，当自己已经死了。我对自己说。" },
    { speaker: "主角内心", emotion: "痴迷", line: "我喜欢帆布鞋。细密交错的鞋带，颇具质感的帆布鞋身，以及稍稍收束包裹脚踝的鞋口。一切都是那么和谐完美。" },
    { speaker: "主角内心", emotion: "扭曲", line: "但我从来没有穿过帆布鞋。我只喜欢别人脚上的帆布鞋。" },
    { speaker: "系统", emotion: "沉寂", line: "记忆中的画面定格在一扇厚重的防盗门前。门内是灯火通明的庭院，门外是雨衣下瑟缩的影子。", isStage: true },
    { speaker: "主角内心", emotion: "阴暗", line: "那双鞋子的主人来到了一个硕大的庭院前面。厚厚的防盗门将我和那双鞋无情地分开。" },
    { speaker: "主角内心", emotion: "决意", line: "但是门只能拦住活人，拦不住鬼魂。" },
    { speaker: "主角内心", emotion: "低沉", line: "一个想法在我心中发芽。" },
    { speaker: "系统", emotion: "过渡", line: "法庭的轮廓重新凝聚，日光灯的嗡鸣声回到耳边。审判还在继续。", isStage: true },
  ],

  // Li Ying's statement - triggers on discovery (no special condition)
  court_failure_liying_statement: [
    { speaker: "系统", emotion: "肃穆", line: "证人席上坐着一个年轻的女孩，校服的领口被她无意识地攥紧。法庭里的空调嗡嗡作响，她的声音很轻，但每个字都清晰。", isStage: true },
    { speaker: "李颖", emotion: "平静", line: "妈妈在五年前死了。死因不清楚，尸体也没有找到。" },
    { speaker: "李颖", emotion: "困惑", line: "没有警察的通报，只有爸爸一句话——'妈妈死了，以后只有我们父女二人了。'" },
    { speaker: "李颖", emotion: "陈述", line: "爷爷是有名的企业家，爸爸继承了爷爷的企业，平时十分忙碌，和我少有交流。" },
    { speaker: "李颖", emotion: "回忆", line: "妈妈一直作为家庭主妇待在家里。除了我们一家三口，家中还有一个佣人，一个厨师。" },
    { speaker: "李颖", emotion: "疑惑", line: "妈妈其实完全不用承担家务，但她仍然坚持待在家里。没有额外的社交，没有要好的闺蜜。" },
    { speaker: "李颖", emotion: "低声", line: "只有在爸爸陪同的情况下，她才会走出家门。" },
    { speaker: "系统", emotion: "安静", line: "女孩的目光落在自己的膝盖上，手指无意识地绞着校服的下摆。旁听席有人轻轻叹了口气。", isStage: true },
    { speaker: "李颖", emotion: "淡然", line: "妈妈几乎从不讨论娘家的事，我见到外公外婆的次数屈指可数。" },
    { speaker: "李颖", emotion: "转述", line: "我只能从佣人闲聊的只言片语中听到，妈妈家里似乎并不富裕。或者用他们的话来说，这属于门不当户不对。" },
    { speaker: "李颖", emotion: "沉默", line: "自从妈妈离开以来，爸爸总是很刻意地回避这件事。" },
    { speaker: "李颖", emotion: "犹豫", line: "除此之外，他对我的关心也更多了。最近他给我买了很多衣服，让我试。" },
    { speaker: "李颖", emotion: "不安", line: "其中部分款式对我实在有些成熟。爸爸却说女大十八变，以后会用上的。" },
    { speaker: "李颖", emotion: "恍惚", line: "不知道为什么，这些衣服让我想起妈妈……" },
    { speaker: "系统", emotion: "凝重", line: "法庭里安静了几秒。书记员的笔停在半空，检察官微微皱眉，似乎捕捉到了什么。", isStage: true },
    { speaker: "李颖", emotion: "怀念", line: "妈妈经常穿一件红色的连衣裙。同样的裙子她的衣柜里摆了好几件，每年爸爸都会送她一模一样的。" },
    { speaker: "李颖", emotion: "期待", line: "明天就是我的十八岁生日。最近爸爸对我异常关心，每天早早回家，亲自给我做饭，问我学校里的事情。" },
    { speaker: "李颖", emotion: "感慨", line: "他以前从来不会做这种事情。过去都是妈妈在照顾我。" },
    { speaker: "李颖", emotion: "矛盾", line: "这突如其来的父爱使我有些不知所措，也第一次感受到来自爸爸的温暖。" },
    { speaker: "李颖", emotion: "迟疑", line: "但是这父爱似乎有些用力过头。有些时候他会问一些奇怪的问题。" },
    { speaker: "李颖", emotion: "不适", line: "比如他会问我今天有没有来月经，并且记录我的生理期周期。" },
    { speaker: "系统", emotion: "压抑", line: "旁听席传来细微的骚动。有人倒吸一口气，有人低下了头。法官敲了一下桌面，示意安静。", isStage: true },
    { speaker: "李颖", emotion: "自我说服", line: "这多少让我觉得有些不舒服。但他也许只是想以自己的方式照顾我，我也渐渐习惯了。" },
    { speaker: "李颖", emotion: "温柔", line: "我很喜欢穿帆布鞋。第一双帆布鞋是妈妈给我买的，妈妈觉得我穿这种鞋子很漂亮，我也觉得很漂亮。" },
    { speaker: "李颖", emotion: "委屈", line: "但是爸爸好像不太喜欢。他更喜欢我穿精致的黑色小皮鞋。" },
    { speaker: "李颖", emotion: "无奈", line: "他说这种鞋子只有那些混社会的喜欢穿，一点也不入流。" },
    { speaker: "李颖", emotion: "压抑", line: "爸爸在这方面非常固执。虽然他不会强制我把鞋子丢掉，但会在几乎任何地方表达对这种鞋子的鄙夷。" },
    { speaker: "李颖", emotion: "倔强", line: "因此我从来不会在他面前穿这双鞋子。回到家里我也会把这双鞋藏好，不让他看见。" },
    { speaker: "李颖", emotion: "思念", line: "每到这种时刻，我就会开始想妈妈。" },
    { speaker: "系统", emotion: "过渡", line: "女孩的声音渐渐低下去，法庭里只剩下空调的嗡鸣和纸张翻动的声音。审判还在继续。", isStage: true },
  ],
};

// ---------------------------------------------------------------------------
// Segment selection logic
// ---------------------------------------------------------------------------

export interface CourtTriggerContext {
  failCount: number;
  hasItem: (id: string) => boolean;
  hasInvestigated: (id: string) => boolean;
  hasOpenedSafe2: boolean;
}

/** Determine which court segment to play on failure based on game progress */
export function selectFailureSegment(ctx: CourtTriggerContext): CourtSegmentId {
  const { failCount, hasItem, hasInvestigated, hasOpenedSafe2 } = ctx;

  // First failure: always play court_01 (Li Ying testimony)
  if (failCount === 0) return "court_01_liying_testimony";
  // Second: security route
  if (failCount === 1) return "court_02_security_route";
  // After getting mansion_keyring: housekeeper
  if (hasItem("mansion_keyring") && failCount === 2) return "court_03_housekeeper_keyring";
  // Cook testimony
  if (failCount === 3) return "court_04_cook_kitchen";
  // After finding true diary (investigate, not pickup)
  if (hasInvestigated("investigate_true_diary") && failCount >= 4) return "court_05_liying_diaries";
  // After opening safe 2
  if (hasOpenedSafe2 && failCount >= 5) return "court_07_password_and_shoes";

  // Cycle through available segments based on fail count
  const pool: CourtSegmentId[] = [
    "court_failure_monologue",
    "court_failure_liying_statement",
    "court_02_security_route",
    "court_04_cook_kitchen",
    "court_failure_generic",
  ];
  return pool[failCount % pool.length];
}

// ---------------------------------------------------------------------------
// CG Image mapping: speaker -> image path
// ---------------------------------------------------------------------------

const COURT_CG_MAP: Record<string, string> = {
  "保安": "/court_guard.png",
  "厨师": "/court_chef.png",
  "法官": "/court_judge.png",
  "管家": "/court_butler.png",
  "李青": "/court_liqing.png",
  "李颖": "/court_liying.png",
  "主角": "/court_protagonist.png",
  "主角内心": "/court_protagonist.png",
};

const DEFAULT_CG = "/court_judge.png";

function getCourtCG(speaker: string): string {
  return COURT_CG_MAP[speaker] || DEFAULT_CG;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface CourtSceneProps {
  segmentId: CourtSegmentId;
  onComplete: () => void;
  /** For ending 2: after court_end_02, show choice */
  onChoice?: (choice: "tell_truth" | "silence") => void;
  showChoice?: boolean;
}

export default function CourtScene({ segmentId, onComplete, onChoice, showChoice }: CourtSceneProps) {
  const lines = useMemo(() => COURT_SCRIPTS[segmentId] || COURT_SCRIPTS.court_failure_generic, [segmentId]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const advance = useCallback(() => {
    setCurrentIndex((prev) => {
      const next = prev + 1;
      if (next >= lines.length) {
        if (!showChoice) onComplete();
        return prev;
      }
      return next;
    });
  }, [lines.length, onComplete, showChoice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showChoice && currentIndex >= lines.length - 1) return; // Don't advance past choice point
      if (e.key === "e" || e.key === "E" || e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, showChoice, currentIndex, lines.length]);

  // Reset index when segment changes
  useEffect(() => {
    setCurrentIndex(0);
  }, [segmentId]);

  const currentLine = lines[currentIndex];
  const isAtEnd = currentIndex >= lines.length - 1;
  const showChoiceButtons = showChoice && isAtEnd;

  // Speaker color mapping
  const getSpeakerColor = (speaker: string): string => {
    switch (speaker) {
      case "法官": return "text-amber-300";
      case "主角": case "主角内心": return "text-slate-200";
      case "李颖": return "text-pink-300";
      case "保安": return "text-red-300";
      case "管家": return "text-orange-300";
      case "厨师": return "text-purple-300";
      case "李青": return "text-cyan-300";
      case "检方": return "text-yellow-400";
      case "系统": return "text-slate-500";
      default: return "text-slate-300";
    }
  };

  // Get the CG image for the current speaker
  const cgImage = currentLine ? getCourtCG(currentLine.speaker) : DEFAULT_CG;

  return (
    <div
      className="relative flex h-full w-full flex-col cursor-pointer select-none overflow-hidden bg-black"
      onClick={() => { if (!showChoiceButtons) advance(); }}
    >
      {/* Full-bleed CG background image */}
      <div className="absolute inset-0">
        <img
          src={cgImage}
          alt=""
          className="h-full w-full object-cover transition-opacity duration-300"
          draggable={false}
        />
        {/* Gradient overlay at bottom to blend into dialog box */}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/90 to-transparent" />
      </div>

      {/* Spacer to push dialog to bottom */}
      <div className="flex-1" />

      {/* Bottom dialog box overlay */}
      <div className="relative z-10 w-full border-t border-slate-700/40 bg-slate-900/90 px-6 py-5 backdrop-blur-sm">
        {/* Speaker name */}
        {currentLine && (
          <div className="mb-2 flex items-center gap-2">
            <span className={`text-sm font-bold ${getSpeakerColor(currentLine.speaker)}`}>
              {currentLine.speaker === "系统" ? "" : currentLine.speaker}
            </span>
            {currentLine.emotion && currentLine.speaker !== "系统" && (
              <span className="text-xs text-slate-500">({currentLine.emotion})</span>
            )}
          </div>
        )}

        {/* Line text */}
        {currentLine && (
          <p className={`text-base leading-relaxed ${currentLine.isStage ? "italic text-slate-500" : "text-slate-100"}`}>
            {currentLine.line}
          </p>
        )}

        {/* Choice buttons for ending 2 */}
        {showChoiceButtons && onChoice && (
          <div className="mt-4 flex gap-4">
            <button
              onClick={(e) => { e.stopPropagation(); onChoice("tell_truth"); }}
              className="flex-1 rounded-lg border border-amber-600 bg-amber-900/60 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-800/80 transition-colors"
            >
              说出真相
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onChoice("silence"); }}
              className="flex-1 rounded-lg border border-slate-600 bg-slate-800/60 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700/80 transition-colors"
            >
              沉默
            </button>
          </div>
        )}

        {/* Progress indicator */}
        {!showChoiceButtons && (
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>点击 / E / 空格 继续</span>
            <span>{currentIndex + 1}/{lines.length}</span>
          </div>
        )}
      </div>
    </div>
  );
}