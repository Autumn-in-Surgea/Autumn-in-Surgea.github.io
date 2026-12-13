# 西陆纪事人物美术记录

[十枚故事兵人](../../设定/角色设定图/兵人总览.png) · [可切换朝向、眨眼和乘船的模型图集](http://127.0.0.1:5173/agent/scripts/story-figures.html) · [故事模式](STORY.md)

本轮原画与图标透明底由内置 `image_gen` 生成。人物图采用作者的《明瑾角色设定与服饰全览》作风格和排版参考，保留作者原稿。每人保留一份完整设定图，另用这份设定图生成一张透明背景的单人全身立绘。造型取约 1900–1920 年的服装轮廓、面料和皮革鞋靴，人物本身与科技背景仍以本地 `设定/` 中的世界观原稿为依据。

| 完整设定图 | 单人立绘 | 游戏内资源名 | 服饰校订 |
| --- | --- | --- | --- |
| [华明瑾](../../设定/角色设定图/华明瑾.png) | [全身](../../设定/立绘/华明瑾.png) | `myoukin` | 首稿采用 |
| [折葉](../../设定/角色设定图/折葉.png) | [全身](../../设定/立绘/折葉.png) | `oriha` | 首稿采用 |
| [巴图](../../设定/角色设定图/巴图.png) | [全身](../../设定/立绘/巴图.png) | `batu` | 首稿采用 |
| [林霖铃](../../设定/角色设定图/林霖铃.png) | [全身](../../设定/立绘/林霖铃.png) | `linling` | 经近代服饰重绘 |
| [尤金](../../设定/角色设定图/尤金.png) | [全身](../../设定/立绘/尤金.png) | `eugene` | 首稿采用 |
| [夏雨前](../../设定/角色设定图/夏雨前.png) | [全身](../../设定/立绘/夏雨前.png) | `yuqian` | 由兵人反绘[港务处职员初稿](../../设定/立绘/夏雨前-初稿.png)，再更新设定图 |
| [唐栩](../../设定/角色设定图/唐栩.png) | [全身](../../设定/立绘/唐栩.png) | `tangxu` | 经近代服饰重绘 |
| [艾琳·维恩](../../设定/角色设定图/艾琳·维恩.png) | [全身](../../设定/立绘/艾琳·维恩.png) | `eirin` | 首稿采用 |
| [塞拉·维克](../../设定/角色设定图/塞拉·维克.png) | [全身](../../设定/立绘/塞拉·维克.png) | `sera` | 经近代服饰重绘 |
| [米拉](../../设定/角色设定图/米拉.png) | [全身](../../设定/立绘/米拉.png) | `mira` | 经近代服饰重绘 |
| [朝雾澪](../../设定/角色设定图/朝雾澪.png) | [全身](../../设定/立绘/朝雾澪.png) | `mio` | 经近代服饰重绘 |

## 交付文件

- `设定/角色设定图/` 存放三视图、服饰和表情等创作资料。单人立绘存放在 `设定/立绘/`，规格为 1024 × 1536 透明 PNG。游戏只从 `public/portraits/` 读取单人立绘 `{id}.webp` 和 192 × 192 头像 `{id}-face.webp`。
- 重新导出时，在项目根目录运行 `NODE_PATH=artifacts/story-tools/node_modules node agent/scripts/portraits.mjs`。需要在该目录安装 `sharp`，也可以改为本机安装目录。换图后按脸部位置校准裁切框。部署使用已导出的 WebP。
- 棋盘使用三维模型。以人物的服装、发型、肤色、显著配件为依据，在 `src/nations/_shared/pawns/` 下用几何体、脸部纹理和既有兵人底座制作。图集从游戏使用的模型与材质渲染。明瑾与折葉共用底座，分别保留单人模型供旧存档使用。
- [标志原图](../../设定/logo.png)保留。用生成的透明蒙版定位四角，合成时将图案内的颜色换回原始像素，消除圆角边缘混入的黑底，输出[透明母版](../../设定/logo-transparent.png)。`agent/scripts/insignia.mjs` 输出 `public/icons/surgea-maple-*.png`。可裁切版在深蓝色底上留安全边距。

## 人物册单人立绘提示词

使用内置 `image_gen`，开启透明背景。每次只传入表中该人物的完整设定图。下方为最终公共提示词，`[Character brief]` 处插入各自的造型要求。表中按成图整理了人物段落的要点。

Use case: stylized-concept. A final vertical 2:3 full length single-character illustration (立绘) with true transparent background for the roster of the original anime game Autumn in Surgea. Use the attached character design document strictly as identity, palette, drawing style and outfit reference. Redraw the character as one premium polished standalone visual novel key visual. Match precisely the face, hair, eye color, signature clothing and period details of this original character. [Character brief] Exquisite delicate and lively clean ink lines, richly graded cel shadows, luminous expressive eyes, finely painted hair with individual flyaways, soft golden rim highlights, tactile fine cloth, enamel and leather details, warm artistic daylight. Natural full-sized anime human proportions, expression with focal gaze and readable silhouette, elegant anatomically correct hands and fingers. Period circa 1905-1920, authentic leather footwear, no sneakers or modern sportswear. Exactly ONE person once, standing upright, full length, centered, filling about 93% of the image height. Both shoes, soles, top of hair or hat fully inside frame with clear margins. Entirely transparent background. No scenery, no backdrop, no floor, no cast shadow, no type, no labels, no frame, no chart, no disembodied props or design sheet details, no watermark or lettering.

| 人物 | 造型与动作 |
| --- | --- |
| 华明瑾 | 银紫长发与深蓝发箍，指尖轻扶圆金框眼镜。另一臂抱着书，藏蓝披肩、白梅胸针和象牙白百褶裙。 |
| 折葉 | 蜂蜜色齐耳短发，白色蕾丝发带，黑色长裙与白围裙。双手捧着系暗红缎带的绣花巾，稍稍欠身。 |
| 巴图 | 花白短发与胡茬，肤色深，沉着严峻。穿深色翻领风衣，戴皮手套，夹着卷宗。 |
| 林霖铃 | 短黑发、棕色报童帽和青绿耳饰。手扶帽檐，颈挂折叠相机，风衣与围巾随步伐扬起。 |
| 尤金 | 深褐卷发，两鬓银白。酒红背心、深紫刺绣礼服与白领巾，单手举起金色怀表。 |
| 夏雨前 | 低马尾，清爽的港务处职员，眼周明净。藏蓝双排扣套装、浅蓝颈巾、紫色胸针，抱着调度夹板与图纸。 |
| 唐栩 | 蜂蜜色长发、黑色高帽和白羽。绯红骑兵礼服、金色绳结、白色马裤、黑色长靴，披风扬起。 |
| 艾琳·维恩 | 浅棕编发与暗红蝴蝶结，雾蓝眼睛，格纹长围巾，深色外套与长裙，双手环抱档案本。 |
| 塞拉·维克 | 银灰短发，浅蓝眼睛，灰色收腰西装与长裙，细金表链。怀抱笔记本，执笔思考。 |
| 米拉 | 深栗短发与珊瑚色发梢，花形发饰，水手领短外套和飘动的长裙。复古耳机挂在颈间，手捧小型音乐盒。 |
| 朝雾澪 | 长黑发与青色发带，深蓝东方剪裁短外套和浪纹长裙。一手遮阳望向远处，一手拿着海岸图册。 |

## 标志透明底提示词

Use case: background-extraction. Edit target: provided square app logo. Remove ONLY the black background in the four outside corners, with genuine alpha transparency outside the existing ivory rounded-square edge. Preserve the ivory rim, full original size edge-to-edge framing, all other original pixels, colours, strokes, portrait, ship, stars, maple leaf and composition unchanged. Do not redraw, restyle or pad. Square PNG.

## 人物首稿提示词

每张图的提示词由下列公共段落、换行和对应的人物段落组成。首稿中的现代物件在下一节列出的六张图中重绘。

Use case: stylized-concept. Produce a finished, beautiful wide 3:2, high resolution anime character design sheet for an original modern fantasy grand strategy game, one person repeated consistently. Image 1 is the author's style and layout reference. Recreate the precise delicate ink work, sophisticated fabric folds, soft pastel cel shading, luminous eyes, elegant ivory negative space, and fine ornamental double-line frames from that example. Make this person's own sheet. Top left quarter: a large, detailed waist-up three-quarter portrait, clear face, with small nameplate at left. Centre: three full length outfits head to toe. Right: inset close-ups of accessories and fabric details, round palette swatches. Bottom strip: front/side/back orthographic costume turnaround, then expressive head angles and varied expressions. All views consistent. Accent colours and tiny corner ornaments specific to this person and their work. Fully clothed practical garments. Do not reuse any university names or text from reference. Use ONLY the exact Chinese name plus romanization given below as the large title, and small neat section labels “服饰设定” “细节” “三视图” “表情”. No other writing or watermark.

### 华明瑾

Title: “华明瑾” “Hwa Myoukin”. Image 1 also defines THIS character. Preserve this heroine exactly, including silvery pale-lilac flowing long hair, navy headband, thin round gold glasses, rippling deep violet eyes, shy reserved expression, white plum blossom brooch, navy capelet edged with gold, bow, ivory pleats, bound book. Show this cape uniform, sailor blouse and skirt, and cream mandarin collar jacket with embroidered plum blossom. Plum branches, gold and indigo.

### 折葉

Title: “折葉” “Oriha”. Female, the Hwa household's personal attendant. Short honey-gold bob just below the ears, straight fringe, ink-black calm eyes, small white frilled hairband, gentle and utterly composed. High-necked long-sleeve black maid dress with neat white apron, tiny dark red bow, tiny gold leaf pin and concealed supply pockets. Also simple everyday dress, fitted travel coat. Folded linens, ornate keys, discreet closed little medicine case, golden leaves. No glasses.

### 巴图

Title: “巴图” “Batu”. An older male northern imperial inspector with a broad weather-beaten face, deep bronze complexion, visibly wrinkled, greying black cropped hair and coarse salt-and-pepper stubble. Sharp tired dark eyes, unsmiling. Imposing dark pine-green heavy canvas trench coat, wide lapels, leather gloves and weathered boots, brass insignia, paper case file. Other outfits are open-collar shirt with suspenders and winter border overcoat. Mountain ridges and pine sprigs. Entirely human, no cybernetics. No glasses, no weapons.

### 林霖铃

Title: “林霖铃” “Lin Linling”. Young woman, vivacious freelance detective, very short black hair, lively dark eyes, distinctive cinnamon-brown newsboy cap, small turquoise gemstone earrings, tan multi-pocket trench coat, sage scarf, old black SLR camera slung around her neck. Other looks: field vest and trousers, casual outfit with satchel. Insets of camera, gemstone, retro feature phone, small vintage laptop, leaf shadows. No glasses.

### 尤金

Title: “尤金” “Eugene”. A mature middle-aged male neuroscientist, elegant, self-contained, gentlemanly. Swept back dark brown hair with conspicuous silver at the temples, calm grey eyes, subtle smile lines, long face. Luxurious golden age imperial clothing, wine-coloured brocade waistcoat, deep plum long frock coat with ornate gold embroidery, white cravat, beautiful brass family mechanical pocket watch with chain. Secondary looks: lab coat and seaside walking suit. Delicate seascape and clockwork details.

### 夏雨前

Title: “夏雨前” “Xia Yuqian”. A young adult female port dispatch engineer. Weary dark eyes with distinctive dark circles, a few pink veins, low messy dark brown ponytail with wispy bangs, professional yet exhausted. Steel grey work jacket with orange reflective stripes, matching utility trousers, black work boots; cheap rectangular tide alert wristwatch, scuffed clipboard. Also show a rain shell, and simple grey knitwear off duty. Crane and container terminal, rain ripples. No glasses.

### 唐栩

Title: “唐栩” “Tang Xu”. 22-year-old woman robotics researcher and gifted equestrian. Light honey golden-brown medium-long hair, grey-green eyes, proud and composed. Main portrait and primary full-body: crimson ceremonial hussar tunic and crimson cape with cavalry crest, ornate antique gold braid, ivory breeches, high dark boots, tall cylindrical black fur busby with scarlet hanging side bag and large white plume. Secondary: simple collegiate blazer with cavalry brooch, lab outfit. Show a little inspection robot, white horse cameo, fine gold filigree. No weapons or glasses.

### 艾琳·维恩

Title: “艾琳·维恩” “Eirin Veyn”. 21-year-old northern female public archives volunteer and law school student. Shoulder-length flaxen brown hair, misty blue eyes, gentle and dignified. Dark evergreen short wool jacket, cream blouse, long charcoal skirt, enamel floral brooch, dark red tartan scarf, handwritten notebook cradled in her hands. Autumn coat, academic outfit, and casual knit cardigan looks. Old tram tickets, folded archival city maps, amber autumn leaves. No glasses.

### 塞拉·维克

Title: “塞拉·维克” “Sera Vik”. 20-year-old woman, metrology intern in a precision-obsessed city. Minimalist sleek ear-length silver-grey short hair, pale cyan grey eyes, focused, intelligent, deadpan. Crisp graphite grey short jacket with small cool cyan markings, pearl grey turtleneck, tapered dark trousers, slim electronic measurement watch, fine pencil and paper notebook. Include field, instrument laboratory and everyday looks. Cyan calibration dials and crisp geometric grids, cool silver. No glasses.

### 米拉

Title: “米拉” “Mira”. 19-year-old young woman indie digital musician and programmer from southern islands, animated bright smile. Short tousled dark chestnut hair with tips dyed coral orange, amber eyes. Faded indigo cropped jacket with handmade colourful pixel badges, light tee, practical trousers and ankle boots, large orange headphones at neck, small portable recorder and light laptop. Show street, ferry, and studio looks. Coral pixel patterns and sound waves. No glasses.

### 朝雾澪

Title: “朝雾澪” “Asagiri Mio”. 20-year-old eastern female student cartographer. Mid-long black hair with softly curled tips, clear deep teal eyes, poised, independent, warm humour. Pale blue-grey standing collar blouse, deep indigo pleated long skirt, short teal-trimmed outer jacket combining traditional eastern tailoring with modern academic style, folded coastal atlas, brass compass on cord. Show also windbreaker with hiking shoes and an everyday tea-house outfit. Topographic contour lines, camera, surveying tools, waves. No glasses.

## 近代服饰重绘提示词

每次输入对应人物的首稿整图，使用下面这段公共提示词，空格后接人物段落。检查全身图、右侧配件和底部转面图中的鞋履。

Use case: stylized-concept, edit. Image 1 is the sheet to revise. Keep the exact same person's identity, face, hair, expression, anime illustration style, positions and size of the portrait and detailed head-to-toe outfits, elegant warm ivory background, ornamental border, accessories grid, front/side/back turnaround and expressions, same wide 3:2 composition and crisp painted detail. Rework the entire costume sheet for circa 1905 to 1918, a beautiful Belle Epoque industrial setting. Every single costume including the turnaround and every detail inset must have historically appropriate footwear with a thin dark leather sole and small stacked heel. Absolutely NO modern sports shoes, trainers, sneakers, white rubber soles, hiking shoes, nylon, zippers or digital gadgets. Preserve only the following title and short section labels 服饰设定 细节 三视图 表情. No small annotations.

### 朝雾澪

Title “朝雾澪” “Asagiri Mio”. Preserve her lovely long black hair, side braids with teal silk ribbons, blue eyes, oriental blue jacket and long skirt, coastline atlas and nautical wave embroidery. Replace the white nylon coat and modern trekking outfit by an indigo waxed cotton travelling cape, brass fasteners and a brown leather map case over a long navy walking skirt and spats. ALL boots and detail inset are slim dark tawny calf leather lace-up boots with a small heel. Brass compass, wooden box camera on a vintage tripod, brass theodolite.

### 米拉

Title “米拉” “Mira”. She is a young adult island musician. Keep her happy expression, tousled dark chestnut bob with coral tips, little coral enamel pin, tropical flowers and blue ocean. Indigo sailor-style fitted short wool jacket with gold piping, cream high-neck blouse, coral silk neckerchief, ankle-length navy walking skirt. Old-fashioned radio operator black and brass round earpieces with thin metal band round neck. Carry punched music paper roll and a little wind-up wooden music box. Other outfits are breezy ivory sailor dress, and a recording studio waistcoat with tailored skirt. ALL shoes deep brown leather button boots. Insets of phonograph, brass earpieces, punched paper strips, musical notation, enamel flowers. Remove modern headphones, laptop, cargo pants, digital symbols, pixel art, plastic, hoodies, tshirts and all modern objects from the entire sheet.

### 塞拉·维克

Title “塞拉·维克” “Sera Vik”. Keep her short silver-grey hair, pale cyan grey eyes and focused expression, graphite and ice-blue palette. Dress a sophisticated woman scientist in a tailored high-collared graphite 1908 wool suit with small teal enamel pin, pale blue blouse with ribbon tie, nipped waist and long gored ankle-length skirt. Other looks Edwardian laboratory coat over a dress, travelling coat over an ankle-length skirt. All footwear black calf leather lace-up ankle boots. Brass pocket chronometer and chain, ivory dial micrometer, paper lab notebook, silver nib pen. Replace all modern tech and sport, wrist devices, luminescent markings, futuristic skyline with old machinery and a clock tower.

### 夏雨前

Title “夏雨前” “Xia Yuqian”. Keep her tired eyes and low dark messy ponytail, docks in the rain and clipboard. Redesign an early steamship dock dispatcher. Worn indigo duck canvas work jacket, small dull brass buttons, ivory high-collared shirt, wide high-waisted plain navy work trousers, dark leather lace-up work boots. Also oilskin rain cape, simple high-necked wool cardigan and long skirt off duty. Insets of a brass pocket watch, stitched buttons, paper schedules, worn leather boots, steam freighter, riveted cranes and wooden crates. Entirely remove reflective stripes, modern electronics, shipping containers, modern cargo pockets or zippers from all panels.

### 林霖铃

Title “林霖铃” “Lin Linling”. Keep her short black hair, lively dark eyes, brown newsboy cap, turquoise earrings, tan belted cotton detective trench coat and sage scarf. She uses an early bellows folding camera on a brown leather strap. Also a tweed waistcoat over a high-collared blouse and high-waist breeches tucked into boots, and a cream fitted walking jacket over long plaid skirt. Thin soled brown lace-up leather boots in every view. Replace ALL electronics in the detail panels with a 1905 bellows camera, leather notepad and magnifying glass. No mobile phone, no laptop, no cargo trousers.

### 唐栩

Title “唐栩” “Tang Xu”. Keep her honey brown hair, eyes, beautiful ornate crimson and gold hussar tunic, tall black busby with plume, riding breeches tucked into tall black leather riding boots, white horse. Secondary outfits: Edwardian school jacket with an ankle-length tartan skirt and vintage fitted white laboratory coat over shirtwaist and long skirt. Replace robot dog with a delightful palm-sized miniature brass clockwork wind-up horse with a tiny winding key. No modern machinery anywhere.

## 夏雨前的兵人反绘与设定图

以[兵人图集](../scripts/story-figures.html)里的夏雨前为造型依据，先生成[透明全身初稿](../../设定/立绘/夏雨前-初稿.png)，再绘制[人物设定图](../../设定/角色设定图/夏雨前.png)。两次均以艾琳·维恩的设定图为画风参考。人物册使用从这份设定图重新绘制的[单人立绘](../../设定/立绘/夏雨前.png)。

### 立绘初稿提示词

Use case: stylized-concept. Create a single beautiful full-length anime visual novel standing character illustration (立绘), a 2:3 vertical transparent PNG for the original grand strategy game Autumn in Surgea. The only subject is Xia Yuqian (夏雨前), a young adult woman, a port scheduling engineer in her mid-twenties.
Image 1 is the actual game pawn and definitive design reference. Translate this charming little figure into a sophisticated normal-proportioned anime adult, not a chibi. Image 2 is a drawing-style reference ONLY: use its clean delicate anime linework, luminous eyes, fine cloth shading and elegant soft colour rendering, not its character or her outfit.
Identity from the pawn: very dark espresso brown, nearly black hair with soft plum reflections, tidy thick side-swept bangs, one subtle cowlick on the crown, long low ponytail tied with navy ribbon resting to the viewer's left, two soft face-framing strands. Large expressive smoky brown eyes with small honey highlights, a tiny gold stud, oval face, a faint warm blush. Calm, intelligent, slightly reserved and a soft almost-smile. Fresh clear healthy skin around and below the eyes. NO dark circles, NO eye bags, no heavy shadows or redness, no glasses, no dishevelment.
She is a smart ordinary office lady employed by the port authority. Understated, flattering 1910s–early 1920s business tailoring echoing the pawn: deep navy-blue fitted double-breasted office jacket with two rows of small warm brass buttons, subtle fine gold piping at cuffs, plain slim matching belt with small brass buckle, high soft ivory blouse with a pale ice-blue silk neck scarf pinned with a small violet brooch. Matching high-waist long tailored navy walking skirt to the lower calf, dark stockings, neat polished dark brown leather lace-up ankle boots with slim leather soles and low stacked heels. Simple, feminine, believable office clothing. No military regalia, no uniform cap, no tools belt, no sportswear or sneakers. In a natural pose, gentle three quarter turn, eye contact with viewer, weight on one foot, she cradles a brown leather dispatch clipboard with an ivory harbour timetable against her chest, and holds a slender rolled cream chart just like the pawn. Show graceful anatomically correct hands, both shoes and entire head, small clear margin. Slim, natural adult proportions. Colourful soft lighting with blue and gold accents, exquisite face detail, premium polished illustrated game art. Isolated figure alone, transparent surroundings, no ground or base, no frame, no text, no watermark, no collage, no other characters.

### 设定图定稿提示词

Use case: stylized-concept. Make one finished, beautiful wide landscape 3:2 anime character design sheet of Xia Yuqian for an original period grand strategy game. Image 1 is the exact character, clothing, face and hair reference to reproduce faithfully in all views. Image 2 is solely for the elegant rendering style and the precise sheet layout, never use its character. Upper left quarter features a large detailed waist-up three-quarter portrait of the woman in image 1 with a gentle confident smile holding her harbor ledger. Give her a fresh rested clear face, dark warm brown eyes, clean pale skin beneath her eyes without shadows, light blush, tidy dark brown side fringe and glossy LOW ponytail with navy ribbon over shoulder. She is a graceful, professional office lady working in a shipping firm's planning department circa 1915. Preserve her fitted navy double-breasted civilian office jacket, golden piping and brass buttons, ice-blue silk ascot with oval violet brooch, ivory high collar and narrow belt, pleated long navy skirt with gold edged hem, dark stockings, period dark leather lace-up ankle boots, rolled blueprints and brown clipboard. Middle top: three complete full-length variations head to toe, first her exact office suit, second ivory blouse with fitted waistcoat and long skirt, third a rainy-day business coat and closed umbrella. Right column: precise detailed callouts of the brooch, clipboard with dock plans, brass tide pocket watch and 5 color swatches. Bottom strip: full body front side back orthographic turnaround of first suit, then four expressive face angles. Fine delicate ink work, luminous eyes, pale pastel cel shading, restrained gold and navy ornamental double lines, faint misty harbor silhouette in the upper left distance on ivory paper. Nameplate exact “夏雨前” and “Xia Yuqian”. Small neat section labels “服饰设定” “细节” “三视图” “表情”. No other writing, no watermarks. Absolutely no dark circles or tired eyes, no modern items or sneakers, no militaristic details, no extra people.
