import { useCallback } from "react"
import i18next, { type i18n as I18n } from "i18next"
import { initReactI18next, useTranslation } from "react-i18next"
import type { StudioLocale } from "./types"

export const strings = {
  daylight: ["忽明忽暗", "Flicker", "忽明忽暗", "깜빡이는 빛"],
  daylightStyle: ["夏日胶片", "Summer on film", "夏日菲林", "여름 필름"],
  daylightIntro: [
    "她追着一袭白裙跑出老宅，追到山坡上，脚步忽然停了。换上你的角色照和一件信物，用门响、裙摆和渐近的呼吸，讲一场没有对白的重逢。",
    "She follows a white dress out of the house and comes to a stop on a hillside. Bring two portraits and a keepsake. Tell a wordless reunion through the sound of a door, rustling fabric and breath.",
    "她追着一襲白裙跑出老宅，追到山坡上，腳步忽然停了。換上你的角色照和一件信物，用門響、裙襬和漸近的呼吸，講一場沒有對白的重逢。",
    "흰 원피스를 쫓아 옛집을 나선 여자가 언덕에서 걸음을 멈춥니다. 인물 사진과 추억이 담긴 물건을 넣고 문소리와 옷깃, 숨소리로 대사 없는 재회를 그려 보세요.",
  ],
  daylight1: ["楼梯转角", "On the landing", "樓梯轉角", "계단 모퉁이"],
  daylight2: ["推门入夏", "Into the sunlight", "推門入夏", "햇살 속으로"],
  daylight3: ["风吹过山坡", "On the hillside", "風吹過山坡", "바람 부는 언덕"],
  daylight1Detail: ["贴着扶手跟拍，手指松开的瞬间切镜", "Track along the rail and cut as her fingers let go", "貼着扶手跟拍，在指尖鬆開時切鏡", "난간을 따라가다 손끝이 떨어지는 순간 컷 전환"],
  daylight2Detail: ["逆光勾出白裙和花束，跟着她穿过木门", "Follow the backlit dress and bouquet through the door", "逆光勾出白裙和花束，跟着她穿過木門", "역광 속 흰 원피스와 꽃다발을 따라 문밖으로 이동"],
  daylight3Detail: [
    "远景留下两人之间的距离，再切到追赶者的脸",
    "Hold the gap between them in a wide shot, then cut to the runner’s face",
    "遠景留下兩人之間的距離，再切到追趕者的臉",
    "두 사람 사이의 거리를 넓게 담고 뒤쫓던 얼굴로 전환",
  ],
  daylightBrief: [
    "参考 @daylight.mp4 的光线和剪辑节奏（绝不照搬样片演员外貌），拍一支约 60 秒的 16:9 无对白短片。优先用我上传的两张角色照，第一人追，第二人走在前面，全程严格保持各自原本的五官比例、体型、发型、衣着材质与自然步态，不强套样片的服饰或动作习惯；未上传照片时，默认用穿碎花衫的女子追逐手捧百合的白裙女子。\n0–12 秒，老宅里只听见楼下的门响。跟着追赶者下楼，轻触木扶手后松开切镜。\n12–28 秒，切到门外前方角色的逆光背影（未传照片时为白裙与百合花束），跟拍穿过树篱；枝叶遮满画面时切回追赶者，同方向接上脚步。\n28–43 秒，贴近随身信物（默认花束）与掠过脚边的草穗，逐渐加快切镜。让树影自然扫过面庞，亮暗随步伐变化，避免闪白。\n43–60 秒，山坡远景里两人相隔几步。音乐收住，追赶者停步平复呼吸。切到前方角色的背影，在转身之前结束。\n保留夏日逆光和细颗粒。门轴声、衣料摩擦和踩草声逐个对齐动作，最后两秒只留风声。",
    "Use @daylight.mp4 only for lighting mood and editorial timing (never copy the sample actors’ faces or outfits). Make a wordless 60-second film in 16:9. Prioritize my two uploaded character images—the first pursues, the second walks ahead—strictly preserving each character’s native facial proportions, build, hairstyle, attire, and natural gait; if no images are uploaded, default to a woman in a floral blouse following a woman in white carrying lilies.\n0–12s. A door sounds downstairs. Track the pursuer down a dim staircase and cut on releasing the wooden rail.\n12–28s. Follow the backlit silhouette of the person ahead (a white dress and lilies by default) through the doorway and hedge. Cut on a passing branch to the pursuer moving in the same direction.\n28–43s. Alternate close-ups of the keepsake in hand (bouquet by default) and grass brushing past their stride. Shorten the cuts as dappled leaf shadows cross faces. No white flashes.\n43–60s. Hold a wide shot with the two a few steps apart on the hill. Drop the music. Cut from the pursuer catching breath to the other person’s back. End just before they turn.\nKeep warm summer backlight and fine grain. Sync hinges, fabric, and footsteps to contact, leaving only wind for the last two seconds.",
    "參考 @daylight.mp4 的光線和剪接節奏（絕不照搬樣片演員外貌），拍一段約 60 秒的 16:9 無對白短片。優先用我上載的兩張角色照，第一人追，第二人走在前面，全程嚴格保持各自原本的五官比例、體型、髮型、衣着材質與自然步態，不強套樣片的服飾或動作習慣；未上載相片時，預設用穿碎花衫的女子追逐手捧百合的白裙女子。\n0–12 秒，老宅裏傳來樓下的門響。跟着追趕者下樓，輕觸木扶手後鬆開切鏡。\n12–28 秒，切到門外前方角色的逆光背影（未傳相片時為白裙與百合花束），跟拍穿過樹籬；枝葉遮滿畫面時切回追趕者，同方向接上腳步。\n28–43 秒，貼近隨身信物（預設花束）和掠過腳邊的草穗，逐漸加快切鏡。讓樹影自然掃過面龐，避免閃白。\n43–60 秒，山坡遠景裏兩人相隔幾步。音樂收住，追趕者停步平復呼吸。切到前方角色的背影，在轉身前結束。\n保留夏日逆光和細顆粒。門軸聲、衣料摩擦和踩草聲逐一對齊動作，最後兩秒只留風聲。",
    "@daylight.mp4 의 빛과 편집 리듬만 참고해(샘플 배우의 외모나 의상은 가져오지 않음) 16:9, 약 60초 분량의 대사 없는 단편을 만든다. 업로드한 두 캐릭터 이미지를 우선 사용해 첫 번째 인물이 두 번째 인물을 쫓게 하고, 각 캐릭터 본연의 이목구비 비율, 체형, 헤어, 의상 재질과 자연스러운 걸음걸이를 끝까지 유지한다. 사진이 없으면 꽃무늬 블라우스의 여자가 백합을 든 흰 원피스의 여자를 따라간다.\n0–12초. 아래층에서 문소리가 들린다. 계단을 내려가는 추격자를 따라가다 난간에서 손이 떨어질 때 컷을 전환한다.\n12–28초. 역광 속 앞사람의 뒷모습(기본값은 흰 원피스와 백합)을 따라 문과 생울타리를 지난다. 나뭇가지가 화면을 스칠 때 같은 방향으로 달리는 추격자로 이어진다.\n28–43초. 손에 든 물건(기본값 꽃다발)과 발치를 스치는 풀을 점점 짧게 교차 편집한다. 나뭇잎 그림자로 밝기를 자연스럽게 바꾸며 번쩍임은 피한다.\n43–60초. 언덕 위 몇 걸음 떨어진 두 사람을 넓게 담는다. 음악이 멎고 숨을 고르는 추격자에서 앞사람의 뒷모습으로 전환해 돌아보기 직전에 끝낸다.\n여름 역광과 고운 필름 입자를 살리고 문소리, 옷 스치는 소리, 발소리를 동작에 맞춘 뒤 마지막 2초는 바람 소리만 남긴다.",
  ],
  launch: ["Qoder Video 发布片", "Qoder Video launch", "Qoder Video 發佈片", "Qoder Video 소개 영상"],
  productDemo: ["产品演示", "Product demo", "產品示範", "제품 데모"],
  launchStyle: ["极简动态排版", "Minimal kinetic type", "極簡動態排版", "미니멀 키네틱 타이포그래피"],
  launchIntro: [
    "一张跑鞋照，怎么拍出绕到鞋子另一侧的镜头？用一段操作演示揭晓答案。换上你的产品截图和成果素材，沿用这套节奏，讲清一个核心功能。",
    "How do you film the other side of a shoe from one photo? A short demo shows how. Swap in your own screens and results to introduce one feature with the same rhythm.",
    "一張跑鞋相，怎樣拍出繞到鞋子另一邊的鏡頭？用一段操作示範揭曉答案。換上你的產品截圖和成果素材，沿用這套節奏，講清一個核心功能。",
    "사진 한 장으로 운동화 반대편까지 어떻게 담을까요? 짧은 시연으로 답을 보여 줍니다. 직접 만든 화면과 결과물로 핵심 기능 한 가지를 소개해 보세요.",
  ],
  launch1: ["从一张照片开始", "Start with a still", "由一張相片開始", "사진 한 장에서 시작"],
  launch2: ["指定运镜", "Direct the camera", "指定運鏡", "카메라 움직임 지정"],
  launch3: ["绕到另一侧", "The other side", "繞到另一邊", "반대편까지"],
  launch1Detail: ["白底大字退开，露出跑道上的橙色跑鞋", "Type pulls back to reveal an orange shoe on the track", "白底大字退開，露出跑道上的橙色跑鞋", "큰 글자가 물러나며 트랙 위 주황색 운동화가 등장"],
  launch2Detail: ["放入产品照和运镜参考，指定鞋子保持静止", "Add the photo and motion reference, then lock the shoe in place", "放入產品照和運鏡參考，指定鞋子保持靜止", "제품 사진과 움직임 영상을 넣고 신발을 고정"],
  launch3Detail: [
    "镜头绕过鞋头，让灰模与实拍在同一角度重合",
    "Orbit the toe and match the clay model to the finished shot",
    "鏡頭繞過鞋頭，讓灰模與實拍在同一角度重合",
    "앞코를 돌아가며 같은 각도에서 회색 모델과 완성 컷을 연결",
  ],
  jazz: ["午夜爵士｜雨巷亮灯", "Midnight jazz | Neon alley", "午夜爵士｜雨巷亮燈", "미드나잇 재즈 | 빗골목의 불빛"],
  musicVideo: ["音乐短片", "Music video", "音樂短片", "뮤직비디오"],
  jazzStyle: ["霓虹爵士 MV", "Neon jazz music video", "霓虹爵士 MV", "네온 재즈 뮤직비디오"],
  jazzIntro: [
    "舞者每踩下一拍，雨巷就亮起一盏灯。用一张街景做首帧，让镜头跟着舞步后退，直到霓虹铺满积水。",
    "A sign lights up with each step. Start with a street photo and track backward with the dancer until neon fills the puddles.",
    "舞者每踏下一拍，雨巷就亮起一盞燈。用一張街景做首幀，讓鏡頭跟着舞步後退，直到霓虹鋪滿積水。",
    "발을 디딜 때마다 골목의 불이 하나씩 켜져요. 거리 사진으로 시작해 물웅덩이에 네온이 가득 비칠 때까지 춤을 따라 뒤로 이동하세요.",
  ],
  jazz1: ["雨巷起舞", "First steps", "雨巷起舞", "빗골목의 첫 스텝"],
  jazz2: ["霓虹接力", "Neon rhythm", "霓虹接力", "네온 리듬"],
  jazz3: ["唱片亮起", "The record lights up", "唱片亮起", "빛나는 레코드"],
  jazz1Detail: ["从暗巷正面跟拍舞者", "Track the dancer from the front", "從暗巷正面跟拍舞者", "골목에서 댄서를 정면으로 촬영"],
  jazz2Detail: ["灯箱跟着鼓点依次亮起", "Light the signs on the beat", "燈箱跟着鼓點依次亮起", "드럼에 맞춰 간판이 차례로 켜짐"],
  jazz3Detail: ["拉远镜头，收进唱片和水面倒影", "Pull back to frame the record and reflections", "拉遠鏡頭，收進唱片和水面倒影", "카메라를 뒤로 빼서 레코드와 물에 비친 불빛을 포착"],
  previousFilm: ["上一条样片", "Previous sample", "上一條樣片", "이전 샘플"],
  nextFilm: ["下一条样片", "Next sample", "下一條樣片", "다음 샘플"],
  replaceMedia: ["替换引用", "Replace reference", "替換引用", "참조 바꾸기"],
  deleteMedia: ["删除引用", "Delete reference", "刪除引用", "참조 삭제"],
  noMediaMatch: ["没有匹配的素材", "No matching media", "沒有符合的素材", "일치하는 자료 없음"],
  unsupportedMedia: ["请选择图片、视频或音频", "Choose an image, video or audio file", "請選擇圖片、影片或音訊", "이미지, 동영상 또는 오디오를 선택하세요"],
  referenceError: ["无法预览此素材，请检查文件格式", "Cannot preview this file. Check its format.", "無法預覽此素材，請檢查檔案格式", "미리 볼 수 없습니다. 파일 형식을 확인하세요"],
  insertMedia: ["插入引用", "Insert reference", "插入引用", "참조 삽입"],
  mediaKinds: ["图片、视频或音频", "Images, videos or audio", "圖片、影片或音訊", "이미지, 동영상 또는 오디오"],
  process: ["制作过程", "Production details", "製作過程", "제작 과정"],
  directorReasoning: ["导演思考过程", "Director reasoning", "導演思考過程", "디렉터 사고 과정"],
  related: ["配套文件", "Related files", "配套檔案", "관련 파일"],
  collapsePanel: ["收起右侧栏", "Hide right sidebar", "收起右側欄", "오른쪽 사이드바 접기"],
  expandPanel: ["展开右侧栏", "Show right sidebar", "展開右側欄", "오른쪽 사이드바 열기"],
  viewPicture: ["查看画面", "View image", "檢視畫面", "이미지 보기"],
  prevStep: ["上一步", "Previous step", "上一步", "이전 단계"],
  nextStep: ["下一步", "Next step", "下一步", "다음 단계"],
  liveFollow: ["实时跟随", "Live follow", "即時跟隨", "실시간 추적"],
  backToLive: ["回到实时", "Back to live", "回到即時", "실시간으로"],
  delivery: ["交付", "Delivery", "交付", "전달"],
  deliverFiles: ["交付产物", "Deliver artifacts", "交付產物", "결과물 전달"],
  scenePlan: ["编写分镜时间表", "Write storyboard", "編寫分鏡時間表", "스토리보드 작성"],
  write: ["编写", "Write", "編寫", "작성"],
  renderShot: ["生成镜头", "Generate shot", "產生鏡頭", "장면 생성"],
  checkFrame: ["检视帧", "Inspect frame", "檢視幀", "프레임 검사"],
  reviewFrame: ["检视抽帧画面", "Inspect extracted frame", "檢視抽幀畫面", "추출된 프레임 검사"],
  encode: ["渲染", "Render", "渲染", "렌더링"],
  sandbox: ["云端沙箱终端", "Cloud terminal", "雲端沙箱終端", "클라우드 터미널"],
  executing: ["执行中", "Running", "執行中", "실행 중"],
  uploadingVideoStage: [
    "正在上传参考视频并连接云端沙箱…",
    "Uploading reference video & connecting to cloud sandbox…",
    "正在上載參考影片並連接雲端沙箱…",
    "참고 동영상 업로드 및 클라우드 샌드박스 연결 중…",
  ],
  uploadingAssetStage: [
    "正在上传参考素材并连接云端沙箱…",
    "Uploading reference media & connecting to cloud sandbox…",
    "正在上載參考素材並連接雲端沙箱…",
    "참고 자료 업로드 및 클라우드 샌드박스 연결 중…",
  ],
  allocatingSandboxStage: [
    "正在分配云端导演沙箱…",
    "Connecting to cloud director sandbox…",
    "正在分配雲端導演沙箱…",
    "클라우드 디렉터 샌드박스 연결 중…",
  ],
  waitingForStep: ["正在连接云端沙箱并规划分镜…", "Connecting to cloud sandbox & planning storyboard…", "正在連接雲端沙箱並規劃分鏡…", "클라우드 샌드박스 연결 및 스토리보드 계획 중…"],
  exception: ["异常", "Error", "異常", "오류"],
  halted: ["已终止", "Stopped", "已終止", "중지됨"],
  cover: ["封面", "Cover", "封面", "표지"],
  sequenceFile: ["剪辑时间线", "Timeline", "剪輯時間軸", "타임라인"],
  projectFile: ["工程文件", "Project bundle", "專案檔案", "프로젝트 파일"],
  downloadError: ["下载失败，请重试", "Download failed. Try again.", "下載失敗，請重試", "다운로드 실패. 다시 시도하세요."],
  backTen: ["后退 10 帧", "Back 10 frames", "後退 10 幀", "10프레임 뒤로"],
  forwardTen: ["前进 10 帧", "Forward 10 frames", "前進 10 幀", "10프레임 앞으로"],
  properties: ["片段属性", "Inspector", "片段屬性", "클립 속성"],
  name: ["片段名称", "Clip name", "片段名稱", "클립 이름"],
  position: ["位移", "Offset", "位移", "위치"],
  zoomTime: ["时间线缩放", "Timeline zoom", "時間軸縮放", "타임라인 확대"],
  fewer: ["缩小时间线", "Zoom out", "縮小時間軸", "축소"],
  moreTime: ["放大时间线", "Zoom in", "放大時間軸", "확대"],
  ruler: ["时间标尺", "Time ruler", "時間標尺", "시간 눈금"],
  emptyTrack: ["选择片段以调整属性", "Select a clip to edit", "選擇片段以調整屬性", "편집할 클립을 선택하세요"],
  addCaption: ["添加字卡", "Add title", "新增字卡", "자막 추가"],
  rendering: ["生成中", "Rendering", "產生中", "생성 중"],
  trackCaption: ["字卡与字幕", "Titles", "字卡與字幕", "자막"],
  trackTransition: ["转场特效", "Transitions", "轉場特效", "전환 효과"],
  trackShot: ["视频画面", "Video", "影片畫面", "영상"],
  trackAudio: ["音乐与音效", "Audio", "音樂與音效", "오디오"],
  stage: ["成片放映", "Screening", "成片放映", "상영"],
  refine: ["逐帧精修", "Frame editor", "逐幀精修", "프레임 편집"],
  live: ["云端实况", "Cloud activity", "雲端實況", "실시간"],
  assets: ["产物库", "Assets", "產物庫", "결과물"],
  loop: ["循环", "Loop", "循環", "반복"],
  speed: ["播放速度", "Speed", "播放速度", "재생 속도"],
  prev: ["后退一帧", "Previous frame", "後退一幀", "이전 프레임"],
  next: ["前进一帧", "Next frame", "前進一幀", "다음 프레임"],
  folder: ["打开文件夹", "Open folder", "開啟資料夾", "폴더 열기"],
  revealFile: ["定位本地文件", "Reveal on disk", "定位本機檔案", "로컬 파일 위치 열기"],
  folderNote: ["成片与工程文件保存目录", "Local output directory for videos & bundles", "成片與專案檔案儲存目錄", "동영상 및 프로젝트 저장 폴더"],
  download: ["下载", "Download", "下載", "다운로드"],
  all: ["全部保存", "Save all", "全部儲存", "모두 저장"],
  saved: ["已保存本地", "Saved locally", "已儲存本機", "로컬에 저장됨"],
  downloadingBg: ["后台下载中", "Downloading", "背景下載中", "다운로드 중"],
  waiting: ["此任务尚未交付成片，可切换至云端实况查看实时渲染进度", "No video delivered yet — check Cloud activity for live progress", "此任務尚未交付成片，可切換至雲端實況檢視即時進度", "아직 완성된 영상이 없습니다. 실시간 탭에서 진행 상황을 확인하세요"],
  phase1: ["分镜与脚手架", "Storyboard & setup", "分鏡與腳手架", "스토리보드"],
  phase2: ["镜头与序列帧", "Shots & frames", "鏡頭與序列幀", "장면과 프레임"],
  phase3: ["多轨剪辑抽检", "Editing & review", "多軌剪輯抽檢", "편집 검토"],
  phase4: ["编码封装交付", "Encode & deliver", "編碼封裝交付", "인코딩 및 전달"],
  credits: ["累计消耗", "Credits used", "累計消耗", "누적 소모"],
  directorUnavailable: [
    "当前账号无法使用导演对话模型「{model}」。请切换对话模型后重新发送，视频模型会保持不变。",
    "The director chat model “{model}” is unavailable for this account. Switch chat models and send again. Your video model will stay the same.",
    "目前帳戶無法使用導演對話模型「{model}」。請切換對話模型後重新傳送，影片模型會保持不變。",
    "현재 계정에서 감독 대화 모델 ‘{model}’을 사용할 수 없습니다. 대화 모델을 변경한 후 다시 보내세요. 동영상 모델은 그대로 유지됩니다.",
  ],
  videoUnavailable: [
    "视频生成模型「{model}」不可用。请切换视频模型后重新发送。",
    "The video generation model “{model}” is unavailable. Switch video models and send again.",
    "影片生成模型「{model}」無法使用。請切換影片模型後重新傳送。",
    "동영상 생성 모델 ‘{model}’을 사용할 수 없습니다. 동영상 모델을 변경한 후 다시 보내세요.",
  ],
  creditUnavailable: [
    "当前账号没有可用的 Credits。请检查余额和额度限制，或联系管理员。",
    "No Credits are available for this account. Check your balance and spending limits or contact your administrator.",
    "目前帳戶沒有可用的 Credits。請檢查餘額和額度限制，或聯絡管理員。",
    "현재 계정에 사용 가능한 크레딧이 없습니다. 잔액과 사용 한도를 확인하거나 관리자에게 문의하세요.",
  ],
  billingIssue: [
    "计费校验未通过。请核对账号的套餐和用量后重试。",
    "Billing check failed. Review your plan and usage, then try again.",
    "計費驗證未通過。請核對帳戶的方案和用量後重試。",
    "결제 확인에 실패했습니다. 요금제와 사용량을 확인한 후 다시 시도하세요.",
  ],
  accountIssue: [
    "无法使用当前账号提交任务。请检查 Qoder 登录状态、区域和访问权限后重试。",
    "This account could not submit the task. Check your Qoder sign-in, region and access permissions, then try again.",
    "無法使用目前帳戶提交任務。請檢查 Qoder 登入狀態、地區和存取權限後重試。",
    "현재 계정으로 작업을 제출할 수 없습니다. Qoder 로그인 상태, 지역 및 접근 권한을 확인한 후 다시 시도하세요.",
  ],
  switchDirector: ["切换对话模型", "Switch chat model", "切換對話模型", "대화 모델 변경"],
  switchVideo: ["切换视频模型", "Switch video model", "切換影片模型", "동영상 모델 변경"],
  checkAccount: ["检查账号配置", "Check account settings", "檢查帳戶設定", "계정 설정 확인"],
  checkBalance: ["查看余额", "View balance", "查看餘額", "잔액 확인"],
  confirmCreditIssue: [
    "此操作需要使用通用 Credits。请先在 Qoder 中确认付费，再重新提交。",
    "This action requires general Credits. Confirm paid usage in Qoder before retrying.",
    "此操作需要使用通用 Credits。請先在 Qoder 中確認付費，再重新提交。",
    "이 작업에는 일반 크레딧이 필요합니다. Qoder에서 유료 사용을 확인한 후 다시 시도하세요.",
  ],
  sendSeparateSession: ["确认另建会话并发送", "Send in a separate session", "確認另建會話並傳送", "새 세션에서 전송"],
  copyToNewDraft: ["复制到新草稿", "Copy to a new draft", "複製到新草稿", "새 초안으로 복사"],
  openExistingDraft: ["打开已有草稿", "Open existing draft", "開啟已有草稿", "기존 초안 열기"],
  confirmResumeRetry: ["确认重试继续生成", "Confirm resume retry", "確認重試繼續產生", "재개 재시도 확인"],
  resumeWithNewSettings: ["确认按新设置继续生成", "Resume with new settings", "確認以新設定繼續產生", "새 설정으로 재개"],
  reattachOriginalMedia: [
    "新草稿需要重新挂载原素材。",
    "Attach the original media again for this draft.",
    "新草稿需要重新掛載原素材。",
    "이 초안에 원본 미디어를 다시 첨부하세요.",
  ],
  anotherDraftExists: [
    "已另有草稿，请先处理。当前修改已保留。",
    "Another draft exists. Your current edits are preserved.",
    "已有另一份草稿，請先處理。目前的修改已保留。",
    "다른 초안이 있습니다. 현재 수정 내용은 보존됩니다.",
  ],
  waitUploadsBeforeCopy: [
    "请等素材上传完成后再复制。",
    "Wait for uploads to finish before copying.",
    "請等素材上傳完成後再複製。",
    "업로드가 완료되면 복사하세요.",
  ],
  requestChangedBeforeRetry: [
    "请求已变化，请核对后重新提交。",
    "The request changed. Review it before submitting again.",
    "請求已變更，請核對後重新提交。",
    "요청이 변경되었습니다. 확인 후 다시 제출하세요.",
  ],
  openUsageManually: ["请在浏览器中打开", "Open this link in your browser", "請在瀏覽器中開啟", "브라우저에서 열어 주세요"],
  refreshingModels: ["正在获取可用模型…", "Loading available models…", "正在取得可用模型…", "사용 가능한 모델을 불러오는 중…"],
  refreshModelsFailed: ["无法获取可用模型", "Could not load available models", "無法取得可用模型", "모델을 불러올 수 없습니다"],
  noOtherModels: ["暂无其他可用模型", "No other models available", "暫無其他可用模型", "다른 모델이 없습니다"],
  directorDisabled: [
    "当前账号尚未启用导演对话模型「{model}」。请选择已启用的对话模型后重新发送。",
    "Director chat model “{model}” is not enabled for this account. Choose an enabled model and send again.",
    "目前帳戶尚未啟用導演對話模型「{model}」。請選擇已啟用的對話模型後重新傳送。",
    "이 계정에서 감독 대화 모델 ‘{model}’이 활성화되지 않았습니다. 활성화된 모델을 선택하고 다시 보내세요.",
  ],
  directorCatalogUnavailable: [
    "暂时无法获取导演对话模型。请检查网络或账号配置，刷新模型列表后再发送。",
    "Could not load director chat models. Check your connection and account, then refresh the list and send again.",
    "暫時無法取得導演對話模型。請檢查網絡或帳戶設定，重新整理模型清單後再傳送。",
    "감독 대화 모델을 불러오지 못했습니다. 네트워크와 계정을 확인하고 목록을 새로 고친 후 다시 보내세요.",
  ],
  noDirectors: [
    "当前账号没有可用的导演对话模型。请检查账号和工作区权限后刷新。",
    "No director chat models are available. Check your account and workspace permissions, then refresh.",
    "目前帳戶沒有可用的導演對話模型。請檢查帳戶及工作區權限後重新整理。",
    "사용 가능한 감독 대화 모델이 없습니다. 계정과 워크스페이스 권한을 확인한 후 새로 고치세요.",
  ],
  partialSubmission: [
    "部分配置或素材可能已生效，请先核对原工程。",
    "Some changes or assets may already be in the project. Check it before retrying.",
    "部分設定或素材可能已生效，請先核對原專案。",
    "일부 설정이나 자료가 이미 적용되었을 수 있습니다. 다시 시도하기 전에 프로젝트를 확인하세요.",
  ],
  directorsRefreshed: [
    "导演对话模型列表已更新。请选择一个模型后重新发送。",
    "The director chat model list has been refreshed. Choose a model and send again.",
    "導演對話模型清單已更新。請選擇一個模型後重新傳送。",
    "감독 대화 모델 목록이 업데이트되었습니다. 모델을 선택하고 다시 보내세요.",
  ],
  chooseDirector: [
    "当前导演对话模型不可用。请选择其他对话模型后重新发送。",
    "The current director chat model is unavailable. Choose another chat model and send again.",
    "目前的導演對話模型無法使用。請選擇其他對話模型後重新傳送。",
    "현재 감독 대화 모델을 사용할 수 없습니다. 다른 대화 모델을 선택한 후 다시 보내세요.",
  ],
  noDirectorsHint: ["暂无可选的对话模型，请刷新", "No chat models to select. Refresh the list.", "暫無可選的對話模型，請重新整理", "선택할 수 있는 대화 모델이 없습니다. 목록을 새로 고치세요."],
  caption: ["字卡", "Title", "字卡", "자막"],
  transition: ["转场", "Transition", "轉場", "전환"],
  shot: ["画面", "Shots", "畫面", "화면"],
  audio: ["配乐", "Music", "配樂", "음악"],
  split: ["分割", "Split", "分割", "분할"],
  duplicate: ["复制", "Duplicate", "複製", "복제"],
  erase: ["删除", "Delete", "刪除", "삭제"],
  undo: ["撤销", "Undo", "復原", "실행 취소"],
  redo: ["重做", "Redo", "重做", "다시 실행"],
  from: ["起始帧", "Start", "起始幀", "시작"],
  duration: ["持续帧数", "Frames", "持續幀數", "프레임 수"],
  trim: ["裁入帧", "Trim in", "裁入幀", "시작점"],
  opacity: ["不透明度", "Opacity", "不透明度", "불투명도"],
  volume: ["音量", "Volume", "音量", "음량"],
  font: ["字号", "Size", "字級", "크기"],
  color: ["颜色", "Color", "顏色", "색상"],
  fade: ["淡出帧数", "Fade frames", "淡出幀數", "페이드"],
  scale: ["缩放", "Scale", "縮放", "확대"],
  label: ["片段名称或字卡文字", "Clip name or title", "片段名稱或字卡文字", "클립 이름 또는 자막"],
  exportEdit: ["导出精修成片", "Render edit", "匯出精修成片", "편집 내보내기"],
  exportingEdit: ["提交重渲染中…", "Submitting render…", "提交重渲染中…", "렌더링 제출 중…"],
  nativeWorkbench: ["外部 Workbench", "Native Workbench", "外部 Workbench", "외부 Workbench"],
  editNote: ["改动自动保存至本地时间线 · 点击右上「导出精修成片」交由云端沙箱重渲染", "Edits autosave locally · click 'Render edit' to re-render in cloud sandbox", "修改自動儲存至本機時間軸 · 點擊右上「匯出精修成片」交由雲端重渲染", "변경 사항 자동 저장 · '편집 내보내기'로 클라우드 재렌더링"],
  options: ["创作设置", "Creative settings", "創作設定", "제작 설정"],
  director: ["导演模型", "Director model", "導演模型", "감독 모델"],
  refresh: ["刷新", "Refresh", "重新整理", "새로고침"],
  mode: ["创作模式", "Mode", "創作模式", "제작 모드"],
  auto: ["自动导演", "Auto", "自動導演", "자동"],
  ai_videogen: ["VideoGen 实拍", "VideoGen", "VideoGen 實拍", "VideoGen 실사"],
  clip_edit: ["多镜快剪", "Quick cuts", "多鏡快剪", "빠른 편집"],
  frame_sequence: ["逐帧组装", "Frame sequence", "逐幀組裝", "프레임 시퀀스"],
  motion_graphics: ["动态图形", "Motion graphics", "動態圖形", "모션 그래픽"],
  style: ["风格要求（如电影胶片、流体粒子…）", "Style notes (e.g. film grain, minimal…)", "風格要求（如電影菲林、極簡…）", "스타일 요청 (예: 필름 그레인, 미니멀…)"],
  importSkill: ["导入 .zip / SKILL.md", "Import .zip / SKILL.md", "匯入 .zip / SKILL.md", ".zip / SKILL.md 가져오기"],
  importSkillFolder: ["导入文件夹", "Import folder", "匯入資料夾", "폴더 가져오기"],
  addLocalPath: ["粘贴本地素材或 Skill 路径…", "Or paste local media / Skill path…", "或貼上本機素材或 Skill 路徑…", "또는 로컬 미디어 / Skill 경로 붙여넣기…"],
  attachPath: ["添加路径", "Attach path", "加入路徑", "경로 추가"],
  steer: ["正在制作中… 输入补充要求无缝插话，或开启「打断并重做」", "Rendering… type notes to steer seamlessly, or toggle 'Interrupt & restart'", "正在製作中… 輸入補充要求無縫插話，或開啟「中斷並重做」", "생성 중… 추가 요청을 입력하거나 '중단 후 재시작'을 선택하세요"],
  interrupt: ["打断并重做", "Interrupt & restart", "中斷並重做", "중단 후 재시작"],
  added: ["已补充要求", "Direction added", "已補充要求", "지시 추가됨"],
  queuedSteer: ["⏳ 待当前步骤完成后生效", "⏳ Queued for next step", "⏳ 待目前步驟完成後生效", "⏳ 현재 단계 완료 후 적용"],
  appliedSteer: ["💬 插话已生效", "💬 Steered live", "💬 插話已生效", "💬 실시간 반영됨"],
  interruptedPivot: ["⚡ 打断重调", "⚡ Interrupted & pivoted", "⚡ 打斷重調", "⚡ 중단 및 전환됨"],
  reuse: ["用此简报新建", "Reuse brief", "用此簡報新增", "요청 재사용"],
  copyTaskId: ["复制任务 ID", "Copy task ID", "複製任務 ID", "작업 ID 복사"],
  copyTaskIdOk: ["已复制任务 ID", "Task ID copied", "已複製任務 ID", "작업 ID를 복사했습니다"],
  copyTaskIdErr: ["复制失败，请重试", "Failed to copy ID", "複製失敗，請重試", "복사 실패"],
  pendingDraftGuard: [
    "请先处理未发送的草稿和附件。",
    "Review pending drafts and attachments first.",
    "請先處理未傳送的草稿和附件。",
    "먼저 미전송 초안과 첨부 파일을 확인하세요.",
  ],
  archive: ["归档任务", "Archive", "封存任務", "보관"],
  deleteCloud: ["彻底移除云端记录", "Remove from list", "從列表移除", "목록에서 제거"],
  restore: ["恢复任务", "Restore", "還原任務", "복구"],
  archived: ["已归档", "Archived", "已封存", "보관됨"],
  limit: ["最多 24 个素材，每个不超过 500 MiB", "Up to 24 files, 500 MiB each", "最多 24 個素材，每個不超過 500 MiB", "최대 24개, 각 500 MiB"],
  skillLimit: ["Skill 包上限 50 MiB，最多启用 20 个", "50 MiB per skill, up to 20 enabled", "Skill 套件上限 50 MiB，最多啟用 20 個", "스킬당 50 MiB, 최대 20개"],
  auth: ["账号连接", "Account connection", "帳號連線", "계정 연결"],
  demoMode: ["演示模式", "Demo mode", "示範模式", "데모 모드"],
  qoderLogin: ["Qoder 登录态", "Qoder login", "Qoder 登入態", "Qoder 로그인"],
  connected: ["已连接", "Connected", "已連線", "연결됨"],
  global: ["国际版", "Global", "國際版", "글로벌"],
  cn: ["国内版", "CN", "國內版", "중국판"],
  vpc: ["专有版", "VPC", "專有版", "VPC"],
  allTasks: ["全部任务", "All tasks", "全部任務", "모든 작업"],
  filter: ["筛选任务", "Filter tasks", "篩選任務", "작업 필터"],
  more: ["更多", "More", "更多", "더 보기"],
  completed: ["已完成", "Completed", "已完成", "완료"],
  offline: ["当前为离线演示模式，不会扣费或上传真实文件", "Offline demo mode · no charges or uploads", "目前為離線示範模式，不會扣費或上傳真實檔案", "오프라인 데모 모드 · 과금 및 업로드 없음"],
  home: ["首页", "Home", "首頁", "홈"],
  chat: ["对话", "Chat", "對話", "채팅"],
  cinema: ["放映厅", "Cinema", "放映廳", "상영관"],
  error: ["生成失败", "Failed", "生成失敗", "생성 실패"],
  new: ["新建视频", "New video", "新增影片", "새 동영상"],
  recent: ["最近创作", "Recent projects", "最近創作", "최근 작업"],
  inProgress: ["进行中", "In progress", "進行中", "진행 중"],
  toggle: ["切换任务栏 (⌘B)", "Toggle projects (⌘B)", "切換任務列 (⌘B)", "작업 목록 전환 (⌘B)"],
  question: [
    "想拍点什么？",
    "What are we filming?",
    "想拍些甚麼？",
    "무엇을 찍어 볼까요?",
  ],
  ideaCoding: [
    "做一段分屏编程视频，左边写 JavaScript，右边让鼠标划过的地方开出花",
    "Make a split-screen coding video. Write JavaScript on the left and show flowers blooming along the cursor’s path on the right.",
    "做一段分割畫面的程式教學影片，左邊寫 JavaScript，右邊讓滑鼠滑過的地方開出花",
    "화면을 반으로 나눠 왼쪽에서 자바스크립트 코드를 쓰면 오른쪽에서 마우스가 지나간 자리에 꽃이 피는 영상을 만들어 줘.",
  ],
  ideaDebug: [
    "把我用 Qoder 修复重复提交问题的录屏剪成教程，先对比修复前后连点按钮的效果",
    "Turn my Qoder debugging recording into a tutorial. Open with a side-by-side replay of rapid clicks before and after the duplicate submission fix.",
    "把我用 Qoder 修正重複送出問題的螢幕錄影剪成教學，先對比修正前後連按按鈕的效果",
    "Qoder로 중복 제출 오류를 고친 화면 녹화를 튜토리얼로 편집해 줘. 먼저 수정 전후에 버튼을 연속으로 눌렀을 때의 차이를 보여 줘.",
  ],
  ideaWeekly: [
    "把这周的项目周报做成 30 秒汇报视频，先演示新功能，再用时间轴展示下周计划",
    "Turn this week’s project report into a 30-second update. Demo the new feature, then show next week’s plans on a timeline.",
    "把這週的專案週報做成 30 秒簡報影片，先示範新功能，再用時間軸展示下週計畫",
    "이번 주 프로젝트 보고서를 30초 영상으로 만들어 줘. 새 기능을 시연한 뒤 다음 주 계획을 타임라인으로 보여 줘.",
  ],
  ideaSpreadsheet: [
    "录一段 Excel 教程，教同事把 12 张月报合成一张年报，放大每一步点选的位置",
    "Make an Excel tutorial for my team on combining 12 monthly reports into one annual report. Zoom in on each click.",
    "錄一段 Excel 教學，教同事把 12 張月報合成一張年報，放大每一步點選的位置",
    "동료들을 위해 월별 보고서 12개를 연간 보고서 하나로 합치는 엑셀 강의 영상을 만들어 줘. 클릭하는 곳마다 확대해 줘.",
  ],
  ideaTrending: [
    "把这条热点做成 20 秒抖音竖屏视频，开头用一个提问抓住观众，再用时间线讲清来龙去脉",
    "Turn this trending story into a 20-second vertical Douyin video. Open with a question and walk viewers through what happened on a timeline.",
    "把這則熱門話題做成 20 秒抖音直式影片，開頭用一個提問吸引觀眾，再用時間軸講清來龍去脈",
    "이 화제를 20초짜리 더우인 세로 영상으로 만들어 줘. 질문 하나로 시선을 끌고 사건의 흐름을 시간순으로 보여 줘.",
  ],
  ideaBeat: [
    "跟着抖音热门音乐拍一条下班转场视频，踩着鼓点合上电脑，下一秒赤脚走在海边",
    "Make a clocking-off video set to a trending Douyin track. Snap the laptop shut on the beat and cut to a barefoot walk on the beach.",
    "跟着抖音熱門音樂拍一段下班轉場影片，踩着鼓點合上筆電，下一秒赤腳走在海邊",
    "더우인 인기 음악에 맞춰 퇴근 영상을 만들어 줘. 드럼 박자에 맞춰 노트북을 닫는 순간 맨발로 해변을 걷는 장면으로 전환해 줘.",
  ],
  ideaAnimation: [
    "做一段定格动画，让一张旧地图折成纸飞机，飞出窗外，落在地图上的那座小岛",
    "Make a stop-motion film where an old map folds into a paper plane, flies out the window and lands on the island it shows.",
    "做一段定格動畫，讓一張舊地圖摺成紙飛機，飛出窗外，落在地圖上的那座小島",
    "낡은 지도가 종이비행기로 접혀 창밖으로 날아가 지도 속 섬에 착륙하는 스톱 모션 영상을 만들어 줘.",
  ],
  ideaTravel: [
    "剪一支雨天的京都旅行短片，从车窗上的雨滴切到石板路上倒映的红灯笼",
    "Cut a rainy Kyoto travel film from drops on a train window to red lanterns reflected on the wet stone path.",
    "剪一段雨天的京都旅行短片，從車窗上的雨滴切到石板路上倒映的紅燈籠",
    "기차 창문에 맺힌 빗방울에서 젖은 돌길에 비친 붉은 등불로 이어지는 교토 여행 영상을 편집해 줘.",
  ],
  ideaProduct: [
    "为一款气泡水拍 15 秒夏日广告，镜头跟着一颗气泡浮出水面，转场到海边",
    "Make a 15-second summer ad for sparkling water. Follow one bubble to the surface and cut to the beach.",
    "為一款氣泡水拍 15 秒夏日廣告，鏡頭跟着一顆氣泡浮出水面，轉場到海邊",
    "기포 하나를 따라 수면 위로 올라오면 해변으로 장면이 바뀌는 15초짜리 여름 탄산수 광고를 만들어 줘.",
  ],
  ideaMusic: [
    "给一首爵士乐做复古 MV，让整条街的霓虹灯跟着鼓点依次亮起",
    "Make a vintage jazz music video with neon signs lighting up down the street in time with the drums.",
    "為一首爵士樂做復古 MV，讓整條街的霓虹燈跟着鼓點依次亮起",
    "드럼 박자에 맞춰 거리의 네온사인이 차례로 켜지는 복고풍 재즈 뮤직비디오를 만들어 줘.",
  ],
  idea: ["描述画面、镜头和氛围，或添加参考素材（输入 @ 引用已传素材）…", "Describe the scene, camera and mood, or add a reference (type @ to mention)…", "描述畫面、鏡頭和氛圍，或加入參考素材（輸入 @ 引用）…", "장면, 카메라와 분위기를 설명하거나 참고 자료를 추가하세요 (@로 참조)…"],
  edit: ["描述想调整的画面或节奏（输入 @ 引用素材）…", "Describe a change to the scene or pace (type @ to mention media)…", "描述想調整的畫面或節奏（輸入 @ 引用素材）…", "바꿀 장면이나 리듬을 설명하세요 (@로 참조)…"],
  examples: ["从灵感开始", "Start with an idea", "從靈感開始", "아이디어로 시작"],
  quickStart: ["使用", "Use", "使用", "사용"],
  use: ["使用此创意", "Use this idea", "使用此創意", "아이디어 사용"],
  referenceStyle: ["参考风格", "Style reference", "參考風格", "참고 스타일"],
  removeStyle: ["移除参考风格", "Remove style reference", "移除參考風格", "참고 스타일 삭제"],
  formaIntro: [
    "同一个标志并排展示，拉丝和镜面金属的差别一目了然。换成你的品牌图形，用一线高光勾出标志的边缘。",
    "Side by side, the same logo shows how brushed metal differs from a mirror finish. Try your own brand mark and trace its edges with a thin highlight.",
    "同一個標誌並排展示，拉絲和鏡面金屬的差別一目了然。換成你的品牌圖形，用一道細光勾出標誌的邊緣。",
    "같은 로고를 나란히 놓으니 헤어라인 가공과 거울처럼 매끈한 금속의 차이가 한눈에 보입니다. 내 브랜드 로고로 바꿔 가느다란 빛으로 테두리를 따라가 보세요.",
  ],
  shoeIntro: [
    "深蓝跑道衬出鞋面的亮橙色，连针织纹路都清晰可见。拍自己的跑鞋时，把灯放在侧后方，照出鞋底的弧线。",
    "The deep blue track brings out the vivid orange of the shoe, right down to the knit texture. Light your own running shoe from behind and to one side to bring out the curve of the sole.",
    "深藍跑道襯出鞋面的亮橙色，連針織紋路都清晰可見。拍自己的跑鞋時，把燈放在側後方，照出鞋底的弧線。",
    "짙은 파란색 트랙 위에서 선명한 주황색 갑피의 니트 짜임까지 또렷하게 보입니다. 러닝화를 촬영할 때 옆에서 뒤쪽으로 살짝 물러난 곳에 조명을 두어 밑창의 곡선을 살려 보세요.",
  ],
  glacierIntro: [
    "冰壁之间的一点橙色，让人直观感受到冰川有多高。拍户外装备时，也可以用一顶亮色帐篷衬出雪山的巍峨。",
    "A speck of orange between the ice walls gives the glacier a sense of scale. For an outdoor gear campaign, try a bright tent against a towering snowcapped peak.",
    "冰壁之間的一點橙色，讓人直觀感受到冰川有多高。拍戶外裝備時，也可以用一頂亮色帳篷襯出雪山的巍峨。",
    "얼음 절벽 사이에 찍힌 작은 주황색 점 하나로 빙하의 높이가 실감 납니다. 아웃도어 장비를 촬영할 때는 밝은 색 텐트를 세워 설산의 웅장함을 살려 보세요.",
  ],
  catIntro: [
    "几只长相一样的猫把白色影棚变成了小型秀场。用自家猫咪的正面照搭配几张配饰图，让每次换装都踩准鼓点。",
    "A cast of identical cats turns a white studio into a miniature runway. Pair a front-facing photo of your cat with a few accessory shots and time each outfit change to the beat.",
    "幾隻長得一模一樣的貓把白色影樓變成了小型時裝秀場。用自家貓咪的正面照搭配幾張配飾圖，讓每次換裝都跟上鼓點。",
    "똑같이 생긴 고양이들이 하얀 스튜디오를 작은 패션쇼 무대로 바꿉니다. 반려묘의 정면 사진에 액세서리 사진 몇 장을 더하고 드럼 박자에 맞춰 옷을 바꿔 보세요.",
  ],
  iceIntro: [
    "纸驯鹿飞出贺卡，把桌上的小剧场一路带到窗外。试着把家乡的地标折成纸景，在卡片的空白处写下祝福。",
    "Paper reindeer leap out of a greeting card and carry a tabletop show into the night sky. Fold a local landmark out of paper and write a wish in the space beside it.",
    "紙馴鹿飛出賀卡，把桌上的小劇場一路帶到窗外。試着把家鄉的地標摺成紙景，在卡片的空白處寫下祝福。",
    "종이 순록이 카드에서 날아오르며 탁자 위 작은 무대가 창밖까지 이어집니다. 고향의 명소를 종이로 접어 꾸미고 카드의 빈 곳에 축하 인사를 적어 보세요.",
  ],
  neptuneIntro: [
    "冷光掠过鞋身的孔洞，让一双鞋看起来像件雕塑。选一款轮廓鲜明的鞋，让光线沿着鞋底缓慢移动。",
    "Cool light skims the openings in the shoe, giving it a sculptural quality. Choose a shoe with a distinctive silhouette and let a beam of light travel slowly along the sole.",
    "冷光掠過鞋身的孔洞，讓一雙鞋看起來像件雕塑。選一款輪廓鮮明的鞋，讓光線沿着鞋底緩慢移動。",
    "차가운 빛이 신발의 빈틈을 스치자 한 켤레의 신발이 조각 작품처럼 보입니다. 실루엣이 뚜렷한 신발을 골라 밑창을 따라 조명을 천천히 움직여 보세요.",
  ],
  cocoaIntro: [
    "直到杯沿出现，才看出整座雪镇原来都在热可可上。换成店里的招牌甜点，用糖霜铺雪，把店招挂上小木屋。",
    "Only when the rim comes into view do we see that the snowy village sits on a mug of cocoa. Try your signature dessert, dust it with icing sugar and hang your shop sign on a tiny cabin.",
    "直到杯沿出現，才看出整座雪鎮原來都在熱朱古力上。換成店裏的招牌甜品，用糖霜鋪雪，把店招掛上小木屋。",
    "컵 가장자리가 보이는 순간 눈 덮인 마을이 통째로 코코아 위에 놓여 있었다는 걸 알게 됩니다. 가게의 대표 디저트에 슈거 파우더로 눈을 뿌리고 작은 오두막에 가게 간판을 달아 보세요.",
  ],
  sneezeIntro: [
    "树枝间先露出一个湿漉漉的鼻头，给节日问候添了点悬念。换成自家宠物的照片，等它看向镜头时再打出祝福语。",
    "A wet nose peeking through the branches adds a little suspense to a holiday greeting. Try a photo of your own pet and hold the greeting until your pet looks at the camera.",
    "樹枝間先露出一個濕漉漉的鼻頭，給節日問候添了點懸念。換成自家寵物的照片，等牠望向鏡頭時再打出祝福語。",
    "나뭇가지 사이로 촉촉한 코가 먼저 보여 누구의 연말 인사일지 궁금해집니다. 반려동물 사진을 넣고 카메라를 바라보는 순간에 맞춰 인사말을 띄워 보세요.",
  ],
  amberIntro: [
    "花影落在琥珀色的香水瓶旁，让人联想到温暖的花香。按香水的主调挑一枝鲜花，放在镜头前虚化成一抹颜色。",
    "Flower shadows beside the amber bottle hint at a warm floral scent. Choose a bloom that matches the main note and soften it into a wash of color close to the lens.",
    "花影落在琥珀色的香水瓶旁，讓人聯想到溫暖的花香。按香水的主調挑一枝鮮花，放在鏡頭前虛化成一抹顏色。",
    "호박빛 향수병 옆에 드리운 꽃 그림자가 포근한 꽃향기를 떠올리게 합니다. 향수의 중심 향에 어울리는 꽃 한 송이를 렌즈 가까이 두고 색만 은은하게 번지도록 초점을 맞춰 보세요.",
  ],
  roommateIntro: [
    "门里门外两只猫的第一次对视，讲完了新室友报到的故事。开门前先留一拍，拍清楚大猫竖起耳朵的反应。",
    "One look between two cats across a doorway tells the whole story of a new roommate moving in. Pause a beat before the door opens to catch the bigger cat pricking up its ears.",
    "門裏門外兩隻貓的第一次對望，講完了新室友報到的故事。開門前先停一拍，拍清楚大貓豎起耳朵的反應。",
    "문을 사이에 둔 두 고양이가 처음 눈을 맞추는 순간 새 룸메이트의 이사 이야기가 완성됩니다. 문을 열기 전 한 박자 쉬며 큰 고양이가 귀를 쫑긋 세우는 모습을 담아 보세요.",
  ],
  coastIntro: [
    "路旁的红花和车身彼此呼应，串起一段明亮的海岸之旅。剪自己的自驾游时，可以用沿途反复出现的颜色衔接画面。",
    "Red flowers by the road echo the color of the car on a sunlit coastal drive. When editing your own road trip, look for a color that keeps turning up and use it to link scenes.",
    "路旁的紅花和車身彼此呼應，串起一段明亮的海岸之旅。剪輯自己的自駕遊時，可以用沿途反覆出現的顏色銜接畫面。",
    "길가의 붉은 꽃과 같은 색 자동차가 햇살 가득한 해안 여행길을 잇습니다. 드라이브 영상을 편집할 때 길을 따라 자주 보이는 색으로 장면을 연결해 보세요.",
  ],
  formaStyle: ["金属材质动效", "Metallic motion graphics", "金屬材質動效", "메탈 모션 그래픽"],
  shoeStyle: ["夜景运动广告", "Night sports commercial", "夜景運動廣告", "야간 스포츠 광고"],
  glacierStyle: ["冷调自然纪录片", "Cool-toned nature film", "冷調自然紀錄片", "차가운 색감의 자연 다큐"],
  catStyle: ["白棚萌宠快剪", "Playful studio cuts", "白棚萌寵快剪", "화이트 스튜디오 펫 영상"],
  iceStyle: ["立体纸艺动画", "Pop-up paper animation", "立體紙藝動畫", "팝업 페이퍼 애니메이션"],
  neptuneStyle: ["冷光雕塑渲染", "Cool-lit sculptural render", "冷光雕塑渲染", "차가운 조명의 조형 렌더링"],
  cocoaStyle: ["微缩美食摄影", "Miniature food photography", "微縮美食攝影", "미니어처 푸드 촬영"],
  sneezeStyle: ["暖光节日特写", "Warm holiday close-ups", "暖光節日特寫", "따뜻한 연말 클로즈업"],
  amberStyle: ["逆光香氛微距", "Backlit perfume macro", "逆光香氛微距", "역광 향수 매크로"],
  roommateStyle: ["低机位生活短片", "Low-angle slice of life", "低機位生活短片", "로우 앵글 일상 영상"],
  coastStyle: ["复古海岸公路片", "Vintage coastal road film", "復古海岸公路片", "빈티지 해안 로드 무비"],
  motionDesign: ["动效设计", "Motion design", "動效設計", "모션 디자인"],
  productAd: ["产品广告", "Product ad", "產品廣告", "제품 광고"],
  petShort: ["萌宠短片", "Pet short", "萌寵短片", "반려동물 영상"],
  holidayAnimation: ["节日动画", "Animation", "節日動畫", "시즌 애니메이션"],
  foodShort: ["美食短片", "Food film", "美食短片", "푸드 영상"],
  storyShort: ["剧情短片", "Short film", "劇情短片", "단편 영화"],
  glacierType: ["自然纪录片", "Documentary", "自然紀錄片", "자연 다큐멘터리"],
  coastType: ["旅行短片", "Travel film", "旅行短片", "여행 단편"],
  amberType: ["香氛广告", "Fragrance ad", "香氛廣告", "향수 광고"],
  mute: ["静音", "Mute", "靜音", "음소거"],
  unmute: ["取消静音", "Unmute", "取消靜音", "음소거 해제"],
  glacier: ["冰川尽头", "Beyond the glacier", "冰川盡頭", "빙하의 끝"],
  coast: ["驶向意大利的夏天", "An Italian summer", "駛向意大利的夏天", "이탈리아의 여름으로"],
  amber: ["琥珀之光", "Amber light", "琥珀之光", "호박빛"],
  glacierBrief: [
    "拍一支 12 秒冰川探险短片。若我上传了人物、角色或户外装备（如冲锋衣、帐篷、背包）参考图，全程严格保持该主体原本的外观比例、配色材质与自身动作方式，在巍峨蓝色冰壁间形成尺度对比；未上传参考图时，跟拍穿亮橙冲锋衣的探险者穿过蓝冰峡谷，切到结霜护目镜特写，最后升高俯瞰蜿蜒冰河。",
    "Film a 12-second glacier expedition short. If I uploaded a person, character, or outdoor gear (jacket, tent, pack) reference image, strictly preserve its authentic proportions, colorway, material texture, and natural motion against towering blue ice walls; otherwise follow an explorer in a bright orange shell through a blue ice canyon, cut to frosted goggles, and rise above the winding glacial river.",
    "拍一段 12 秒冰川探險短片。若我上載了人物、角色或戶外裝備（如風衣、帳篷、背囊）參考圖，全程嚴格保持該主體原本的外觀比例、配色材質與自身動作方式，在巍峨藍色冰壁間形成尺度對比；未上載參考圖時，跟拍穿亮橙風衣的探險者穿過藍冰峽谷，切到結霜護目鏡特寫，最後升高俯瞰蜿蜒冰河。",
    "12초 분량의 빙하 탐험 단편을 촬영해 주세요. 인물이나 캐릭터, 아웃도어 장비(재킷, 텐트, 배낭 등) 이미지를 업로드했다면 본연의 비율과 색상, 재질, 자연스러운 움직임을 그대로 유지해 거대한 푸른 빙벽과 대비시키고, 이미지가 없으면 주황색 재킷의 탐험가가 푸른 빙하 계곡을 걷는 모습에서 성에 낀 고글 클로즈업, 굽이치는 빙하 항공 샷으로 이어 주세요.",
  ],
  coastBrief: [
    "拍一支 12 秒海岸公路旅行短片。若我上传了车辆、角色或旅拍素材，全程锁定该车型轮廓、车身颜色与乘员原本形象不变形；未上传参考图时，低机位跟拍一辆复古红色敞篷车驶过阳光明媚的意大利海岸，侧光扫过木纹方向盘，穿出石拱门时海面正逢金色日落。",
    "Film a 12-second coastal road-trip short. If I uploaded a vehicle, character, or travel clip, keep its exact body shape, paint color, and occupant appearance consistent throughout; otherwise track a vintage red convertible along the sunlit Italian coast from a low angle, catch warm sidelight across the wood steering wheel, and pull back through a stone arch into a golden sea sunset.",
    "拍一段 12 秒海岸公路旅行短片。若我上載了車輛、角色或旅拍素材，全程鎖定該車型輪廓、車身顏色與乘員原本形象不變形；未上載參考圖時，低機位跟拍一輛復古紅色開篷車駛過陽光海岸，側光掃過木紋方向盤，穿出石拱門時海面正逢金色日落。",
    "12초 분량의 해안 드라이브 단편을 만들어 주세요. 차량이나 캐릭터, 여행 영상을 업로드했다면 차체 실루엣과 색상, 탑승자의 본래 모습을 끝까지 일관되게 유지하고, 참고 자료가 없으면 햇살 가득한 이탈리아 해안을 달리는 빈티지 빨간 오픈카를 낮은 시점에서 따라가며 핸들 위의 햇빛과 돌 아치 너머 바다의 노을을 담아 주세요.",
  ],
  amberBrief: [
    "拍一支 12 秒逆光精致产品广告。若我上传了香水、护肤品或饮品瓶装图，严格保持原商品的瓶型比例、瓶盖结构、液体色泽与瓶标印刷文字清晰刚性不变形；未上传图片时，以午后斜阳勾勒琥珀色玻璃香水瓶轮廓，微距捕捉流动的折射光斑，最后逆光定格在花瓣与温暖光晕之间。",
    "Film a 12-second backlit luxury product commercial. If I uploaded a fragrance, skincare, or bottle photo, keep its exact bottle geometry, cap structure, liquid hue, and printed label typography crisp and undeformed; otherwise trace an amber glass perfume bottle in slanting afternoon sun, capture flowing caustics in macro, and hold on a hero lockup among backlit petals and warm flare.",
    "拍一段 12 秒逆光精緻產品廣告。若我上載了香水、護膚品或飲品瓶裝圖，嚴格保持原商品的瓶型比例、瓶蓋結構、液體色澤與瓶標印刷文字清晰剛性不變形；未上載圖片時，以午後斜陽勾勒琥珀色玻璃香水瓶輪廓，微距捕捉流動的折射光斑，最後逆光定格在花瓣與溫暖光暈之間。",
    "12초 분량의 역광 프리미엄 제품 광고를 촬영해 주세요. 향수나 스킨케어, 보틀 사진을 업로드했다면 병의 형태 비율과 캡 구조, 액체 색감, 라벨 인쇄 글자를 왜곡 없이 선명하게 유지하고, 이미지가 없으면 오후 햇살로 호박빛 유리 향수병의 윤곽을 살리고 흐르는 굴절광을 접사로 담은 뒤 꽃잎과 따뜻한 빛무리 사이에서 마무리해 주세요.",
  ],
  glacier1: ["冰谷远景", "Ice canyon", "冰谷遠景", "빙하 계곡"],
  glacier2: ["护目镜特写", "Frosted goggles", "護目鏡特寫", "고글 클로즈업"],
  glacier3: ["俯瞰冰河", "River from above", "俯瞰冰河", "빙하 항공 촬영"],
  coast1: ["沿海跟拍", "Coastal tracking shot", "沿海跟拍", "해안 추적 촬영"],
  coast2: ["方向盘特写", "At the wheel", "方向盤特寫", "핸들 클로즈업"],
  coast3: ["落日拱门", "Sunset arch", "落日拱門", "석양의 아치"],
  amber1: ["午后斜阳", "Afternoon light", "午後斜陽", "오후의 햇살"],
  amber2: ["玻璃折射", "Glass refraction", "玻璃折射", "유리 굴절"],
  amber3: ["香水定格", "Final product shot", "香水定格", "제품 정지 화면"],
  glacier1Detail: ["跟随橙色身影缓慢推近", "Push in toward the orange jacket", "跟隨橙色身影緩慢推近", "주황색 재킷을 향해 천천히 전진"],
  glacier2Detail: ["掠过镜片上的霜花", "Pan over frost on the lens", "掃過鏡片上的霜花", "렌즈의 성에를 따라 이동"],
  glacier3Detail: ["镜头升高，河道延伸到远处", "Rise above the winding river", "鏡頭升高，河道延伸至遠方", "굽이치는 강 위로 상승"],
  amber1Detail: ["斜光扫过瓶身的轮廓", "Trace the silhouette in sunlight", "斜光掃過瓶身的輪廓", "햇빛으로 병의 윤곽을 강조"],
  amber2Detail: ["微距捕捉流动的光斑", "Follow the moving caustics", "微距捕捉流動的光斑", "움직이는 빛을 접사로 촬영"],
  amber3Detail: ["逆光定格花瓣和瓶盖", "Hold on the backlit petals", "逆光定格花瓣與瓶蓋", "역광 속 꽃잎을 정지 촬영"],
  coast1Detail: ["低机位跟随红色敞篷车", "Track the car from a low angle", "低機位跟隨紅色開篷車", "낮은 시점에서 자동차 추적"],
  coast2Detail: ["侧光扫过手腕和木纹", "Catch sidelight on the wood", "側光掃過手腕和木紋", "나뭇결에 비치는 측면광"],
  coast3Detail: ["驶出拱门，拉远至海面", "Pull back to reveal the sea", "駛出拱門，拉遠至海面", "아치를 지나 바다로 줌아웃"],
  cat: ["猫咪换装秀", "Catwalk, cat style", "貓咪換裝秀", "고양이 패션쇼"],
  cat1: ["单猫肖像", "Solo portrait", "單貓肖像", "고양이 단독 사진"],
  cat2: ["分身换装", "Costume changes", "分身換裝", "분신들의 패션쇼"],
  cat3: ["回到原位", "Back in place", "回到原位", "제자리로"],
  cat1Detail: ["白色背景中，黑白猫正对镜头", "Frame the cat against a white backdrop", "白色背景中，黑白貓正對鏡頭", "흰 배경에서 정면을 바라보는 고양이"],
  cat2Detail: ["俯拍穿条纹衫、戴贝雷帽的分身", "Look down on the striped shirt and beret", "俯拍穿條紋衫、戴貝雷帽的分身", "줄무늬 옷과 베레모 차림의 분신들을 위에서 촬영"],
  cat3Detail: ["分身退场，留下一只猫看向镜头", "End on the lone cat looking at the camera", "分身退場，留下一隻貓望向鏡頭", "분신들이 사라지고 카메라를 보는 고양이만 남음"],
  neptune: ["海王星鞋履实验", "Neptune footwear study", "海王星鞋履實驗", "넵튠 슈즈 연구"],
  neptuneBrief: [
    "在纯黑暗棚背景中以雕塑级冷光展示产品（23 秒、9:16）。若我上传了鞋履、潮玩或硬件产品及品牌标志，严格锁定该产品原本的立体轮廓、真实配色、表面结构与品牌标，绝不改成其他鞋款；未上传参考图时，默认旋转展示雕塑感白色镂空鞋履，微距扫过层层孔隙，用冷蓝轮廓光衔接正面特写，最后定格红色标志。",
    "Showcase a product with sculptural cool lighting against pure black (23s, 9:16). If I uploaded a shoe, collectible, or hardware product and brand mark, strictly preserve its true 3D silhouette, colorway, surface details, and logo without morphing it into another design; otherwise rotate a sculptural white hollow-ribbed shoe, glide macro across its openings, cut from a cool-blue rim outline to the front view, and close on a red mark.",
    "在純黑暗棚背景中以雕塑級冷光展示產品（23 秒、9:16）。若我上載了鞋履、潮玩或硬件產品及品牌標誌，嚴格鎖定該產品原本的立體輪廓、真實配色、表面結構與品牌標，絕不改成其他鞋款；未上載參考圖時，預設旋轉展示具雕塑感的白色鏤空鞋履，微距掃過層層孔隙，用冷藍輪廓光銜接正面特寫，最後定格紅色標誌。",
    "칠흑 같은 배경에서 조형미 있는 차가운 조명으로 제품을 선보여 주세요(23초, 9:16). 신발이나 피규어, 하드웨어 제품과 로고를 업로드했다면 본연의 입체 실루엣과 색상, 표면 구조, 로고를 변형 없이 그대로 유지하고, 참고 이미지가 없으면 조각 같은 흰색 타공 슈즈를 회전시키며 구멍 디테일을 접사로 훑고 푸른 윤곽광에서 정면 클로즈업, 빨간 로고 순으로 마무리해 주세요.",
  ],
  neptune1: ["悬浮鞋身", "Floating silhouette", "懸浮鞋身", "공중에 뜬 신발"],
  neptune2: ["镂空细节", "Hollow ribs", "鏤空細節", "타공 디테일"],
  neptune3: ["正面亮相", "Front reveal", "正面亮相", "정면 공개"],
  neptune1Detail: ["旋转鞋身，展示立体曲线", "Rotate the shoe to reveal its curves", "旋轉鞋身，展示立體曲線", "신발을 회전시켜 입체적인 곡선을 강조"],
  neptune2Detail: ["贴近表面，扫过层层孔隙", "Glide along the rows of openings", "貼近表面，掃過層層孔隙", "표면에 가까이 다가가 촘촘한 구멍을 따라 이동"],
  neptune3Detail: ["从冷蓝色轮廓切到白色鞋头", "Cut from a blue outline to the white toe", "從冷藍色輪廓切到白色鞋頭", "푸른 윤곽선에서 흰 앞코로 전환"],
  forma: ["Forma 材质实验室", "Forma material lab", "Forma 材質實驗室", "Forma 소재 연구실"],
  formaBrief: [
    "做一支黑底金属材质设计展示片（40 秒、16:9）。若我上传了品牌图形或标志，全程严格锁定该图形原本的几何轮廓、笔画粗细与间距比例不变形，仅在表面切换材质光影；未上传图形时使用默认 Forma 几何标志。以一线流动高光勾勒标志开场，演示切换材质预设，放大边缘的彩色色散折射，最后并排对照拉丝金属、镜面铬与缎面金的质感差异。",
    "Create a 40-second 16:9 metallic material study on black. If I uploaded a brand mark or logo, lock its exact geometric contours, stroke weights, and spacing across every shot while changing only surface shaders; otherwise use the default Forma mark. Open with a thin highlight sweeping the mark, switch material presets, zoom into rainbow edge dispersion, and compare brushed metal, mirror chrome, and satin gold side by side.",
    "製作一段黑底金屬材質設計展示片（40 秒、16:9）。若我上載了品牌圖形或標誌，全程嚴格鎖定該圖形原本的幾何輪廓、筆畫粗細與間距比例不變形，僅在表面切換材質光影；未上載圖形時使用預設 Forma 幾何標誌。以一道流動高光勾勒標誌開場，示範切換材質預設，放大邊緣的彩色折射，最後並排對照拉絲金屬、鏡面鉻與緞面金的質感差異。",
    "검은 배경 위 금속 재질 모션 디자인 영상(40초, 16:9)을 제작해 주세요. 브랜드 심볼이나 로고를 업로드했다면 본래의 기하학적 윤곽과 획 굵기, 간격 비율을 전혀 변형하지 않고 표면 재질만 전환하며, 이미지가 없으면 기본 Forma 로고를 사용합니다. 곡면을 스치는 하이라이트로 시작해 프리셋 전환과 가장자리 무지갯빛 굴절 클로즈업을 보여 준 뒤 헤어라인 메탈, 미러 크롬, 새틴 골드를 나란히 비교해 주세요.",
  ],
  forma1: ["金属标志", "Metallic logo", "金屬標誌", "금속 로고"],
  forma2: ["切换预设", "Preset switch", "切換預設", "프리셋 전환"],
  forma3: ["效果对照", "Side-by-side results", "效果對照", "효과 비교"],
  forma1Detail: ["让高光沿标志的曲面滑过", "Sweep a highlight along the curved logo", "讓高光沿標誌的曲面滑過", "로고의 곡면을 따라 반사광 이동"],
  forma2Detail: ["从预设菜单切到彩色折射特写", "Cut from the menu to the refracted colors", "從預設選單切到彩色折射特寫", "프리셋 메뉴에서 굴절된 빛의 클로즈업으로 전환"],
  forma3Detail: ["并排呈现多种材质，再拉回操作界面", "Compare the finishes and return to the editor", "並排呈現多種材質，再拉回操作介面", "여러 소재를 나란히 보여 주고 편집기로 복귀"],
  shoe: ["夜跑橙光", "Orange on the night track", "夜跑橙光", "밤을 달리는 오렌지"],
  shoe1: ["跑道侧影", "Trackside profile", "跑道側影", "트랙 위 옆모습"],
  shoe2: ["鞋头正面", "Toe close-up", "鞋頭正面", "앞코 정면"],
  shoe3: ["另一侧轮廓", "Opposite profile", "另一側輪廓", "반대편 실루엣"],
  shoe1Detail: ["用蓝色跑道衬托橙色鞋面", "Frame the orange upper against the blue track", "用藍色跑道襯托橙色鞋面", "파란 트랙을 배경으로 주황색 갑피를 강조"],
  shoe2Detail: ["贴近地面绕到鞋头正前方", "Arc around to the front at ground level", "貼近地面繞到鞋頭正前方", "지면 가까이에서 앞코 정면으로 이동"],
  shoe3Detail: ["沿中底曲线带出完整侧面", "Follow the midsole into a full side view", "沿中底曲線帶出完整側面", "중창의 곡선을 따라 신발 옆면 전체를 포착"],
  ice: ["贺卡里的雪橇", "The sleigh in the card", "賀卡裏的雪橇", "카드 속 썰매"],
  ice1: ["窗边贺卡", "A card by the window", "窗邊賀卡", "창가의 카드"],
  ice2: ["驯鹿苏醒", "Reindeer awaken", "馴鹿甦醒", "깨어나는 순록"],
  ice3: ["雪橇升空", "Sleigh takeoff", "雪橇升空", "날아오르는 썰매"],
  ice1Detail: ["从红色窗帘推近桌上的纸树", "Push past the red curtains toward the paper trees", "從紅色窗簾推近桌上的紙樹", "붉은 커튼 사이로 탁자 위 종이 나무에 접근"],
  ice2Detail: ["金色驯鹿从纸面上起身", "Show the golden reindeer rising from the page", "金色馴鹿從紙面上起身", "종이 위에서 일어나는 금빛 순록"],
  ice3Detail: ["跟随红色雪橇飞出窗口", "Follow the red sleigh out the window", "跟隨紅色雪橇飛出窗口", "창밖으로 날아가는 빨간 썰매를 따라 이동"],
  roommate: ["门外的新室友", "The new roommate", "門外的新室友", "문밖의 새 룸메이트"],
  roommate1: ["门缝微光", "Light under the door", "門縫微光", "문틈의 불빛"],
  roommate2: ["侧耳探听", "Listening in", "側耳細聽", "귀 기울이기"],
  roommate3: ["初次见面", "First meeting", "初次見面", "첫 만남"],
  roommate1Detail: ["贴地拍猫靠近门下的一线光", "Track the cat toward a sliver of light", "貼地拍貓靠近門下的一線光", "바닥의 가느다란 빛으로 다가가는 고양이"],
  roommate2Detail: ["从侧面拍猫贴近门板", "Cut to a side view of the cat at the door", "從側面拍貓貼近門板", "문에 얼굴을 가까이 댄 고양이의 옆모습"],
  roommate3Detail: ["门打开，露出纸箱里的小猫", "Reveal the kitten in the box as the door opens", "門打開，露出紙箱裏的小貓", "문이 열리며 드러나는 상자 속 아기 고양이"],
  cocoa: ["热可可环线", "The cocoa express", "熱可可環線", "코코아 순환 열차"],
  cocoaBrief: [
    "拍一段 8 秒、9:16 微缩美食创意短片。若我上传了甜点、饮品或店铺标志图，以其原本真实的器皿造型、食材色泽作为微缩雪村的基底并将店招自然挂上小木屋；未上传图片时，微距跟拍亮起车灯的红色小火车绕过覆雪姜饼屋和松树，随后镜头缓缓升高拉远，揭晓整座雪镇原来建在奶油雪顶的红色热可可马克杯上。",
    "Film an 8-second 9:16 miniature food short. If I uploaded a dessert, drink, or shop logo image, preserve its authentic vessel shape and food textures as the base of the snowy miniature village and hang the sign on a tiny cabin; otherwise track a glowing miniature red train past frosted gingerbread houses and pines in macro, then rise and pull back to reveal the village sitting atop whipped-cream snow on a red mug of hot cocoa.",
    "拍一段 8 秒、9:16 微縮美食創意短片。若我上載了甜品、飲品或店舖標誌圖，以其原本真實的器皿造型、食材色澤作為微縮雪村的基底並將店招自然掛上小木屋；未上載圖片時，微距跟拍亮起車燈的紅色小火車繞過覆雪薑餅屋和松樹，隨後鏡頭緩緩升高拉遠，揭曉整座雪鎮原來建在忌廉雪頂的紅色熱朱古力馬克杯上。",
    "8초, 9:16 미니어처 푸드 단편을 촬영해 주세요. 디저트나 음료, 매장 로고 이미지를 업로드했다면 본래 그릇 형태와 음식 질감을 그대로 살려 눈 덮인 미니어처 마을의 무대로 삼고 작은 오두막에 간판을 달아 주며, 이미지가 없으면 전조등을 켠 빨간 꼬마 기차가 진저브레드 집과 소나무를 지나는 접사에서 천천히 위로 멀어지며 크림 눈이 쌓인 빨간 핫초코 머그잔 전체를 공개해 주세요.",
  ],
  cocoa1: ["火车头特写", "Engine close-up", "火車頭特寫", "기관차 클로즈업"],
  cocoa2: ["穿过雪村", "Through the village", "穿過雪村", "눈 덮인 마을"],
  cocoa3: ["杯中全景", "Village in a mug", "杯中全景", "머그잔 속 마을"],
  cocoa1Detail: ["从红色车头和亮起的车灯开始", "Open on the red engine and glowing headlamp", "從紅色車頭和亮起的車燈開始", "빨간 기관차와 켜진 전조등으로 시작"],
  cocoa2Detail: ["跟拍列车绕过覆雪的姜饼屋", "Follow the train past snowy gingerbread houses", "跟拍列車繞過覆雪的薑餅屋", "눈 덮인 진저브레드 집을 지나는 기차를 따라 이동"],
  cocoa3Detail: ["升高拉远，露出整只红色杯子", "Pull up and back to reveal the red mug", "升高拉遠，露出整隻紅色杯子", "위로 멀어지며 빨간 머그잔 전체를 공개"],
  sneeze: ["树里藏了只柯基", "A corgi in the tree", "樹裏藏了隻哥基", "트리 속 웰시코기"],
  sneeze1: ["炉边圣诞树", "Tree by the fire", "爐邊聖誕樹", "벽난로 옆 트리"],
  sneeze2: ["鼻子露馅", "A nose peeks out", "鼻子露餡", "삐죽 나온 코"],
  sneeze3: ["雪落鼻尖", "Snow on the nose", "雪落鼻尖", "코끝의 눈송이"],
  sneeze1Detail: ["暖色火光映着树上的铃铛", "Frame the bells in the warm firelight", "暖色火光映着樹上的鈴鐺", "벽난로 불빛에 반짝이는 트리 장식"],
  sneeze2Detail: ["枝叶间探出一个小黑鼻子", "Reveal a black nose between the branches", "枝葉間探出一個小黑鼻子", "나뭇가지 사이로 살짝 드러나는 까만 코"],
  sneeze3Detail: ["柯基露出脸，雪花落到鼻尖", "Hold on the corgi as a snowflake lands", "哥基露出臉，雪花落到鼻尖", "얼굴을 내민 웰시코기의 코끝에 눈송이가 내려앉음"],
  sampleCost: ["示例视频所耗积分", "Sample video credits", "範例影片所耗積分", "예시 동영상 크레딧"],
  originalCost: ["原片生成所耗积分", "Original video credits", "原片生成所耗積分", "원본 동영상 생성 크레딧"],
  sampleCostNote: ["来自 Qoder Video 原始生成任务的实际用量。使用样片不会扣除积分。", "Actual credits used by the original Qoder Video task. Using this sample costs no credits.", "來自 Qoder Video 原始生成任務的實際用量。使用範例不會扣除積分。", "Qoder Video 원본 생성 작업의 실제 사용량입니다. 샘플 사용 시 크레딧이 차감되지 않습니다."],
  references: ["使用素材", "Reference materials", "使用素材", "참고 자료"],
  prompt: ["提示词", "Prompt", "提示詞", "프롬프트"],
  revision: ["把俯拍冰河的镜头放到开头，再切到探险者。", "Open on the aerial view, then cut to the explorer.", "將俯瞰冰河的鏡頭放在開首，再切到探險者。", "빙하 항공 촬영으로 시작해서 탐험가로 전환해 주세요."],
  launchBrief: [
    "按 @launch.mp4 的节奏做一支 40 秒、16:9 的产品发布片。若我上传了自己的界面截图、品牌标识与成果素材，全片仅围绕我的产品功能展开，严格保持原始界面排版、按钮、文字与产品外观清晰准确，绝不混入样片中的跑鞋或灰模画面；未上传额外素材时，默认演示 Qoder Video 如何把一张跑鞋照片变成环绕镜头。\n0–8 秒，白底大字里嵌入原始素材，用一句话提出核心痛点，重读词带动画面变化（默认示例：「照片有了，另一面怎么拍？」）。\n8–12 秒，先直观预演想要达成的目标效果或前后对比轨迹（默认跑鞋示例为灰模绕拍鞋头，在正面停半拍）。\n12–24 秒，切进真实产品界面，跟随光标放入素材、设置关键条件、点击触发，逐步放大操作焦点区域并保留原有控件与清晰文字（默认示例指令：「鞋子不动，镜头从左侧绕过鞋头到右侧」）。\n24–36 秒，成果画面铺满屏幕，沿一致节奏做前后对齐切换，锁定产品真实轮廓、配色与光位稳定，再快速闪现两个延伸应用场景。\n36–40 秒，一句简短文案呼应开头提问，品牌标识静留两秒。点击声精准踩拍，成果揭示段交由音乐推进。",
    "Make a 40-second 16:9 product launch film paced like @launch.mp4. When I upload my own UI screens, brand logo, and result clips, dedicate every scene strictly to my product—preserving authentic UI layouts, controls, crisp text, and product appearance with zero sample shoe or clay-shoe imagery; when no extra media is uploaded, default to showing Qoder Video turning one running-shoe photo into an orbit shot.\n0–8s. Embed the starting asset inside bold type on white and animate the stressed word in one sharp question (default example: “One photo. How do you film the other side?”).\n8–12s. Visually preview the target motion or before-and-after goal (default shoe example: a clay model orbiting the toe and pausing head-on for half a beat).\n12–24s. Follow the cursor inside the real UI—add inputs, set the key constraint, and trigger—zooming smoothly into each focal control while keeping original buttons and labels sharp.\n24–36s. Match-cut input and finished result full-screen with geometry, colors, and lighting locked, followed by two quick application flashes.\n36–40s. Answer the opening question in one short line and hold the brand logo for two seconds, syncing clicks to the beat while music carries the reveal.",
    "按 @launch.mp4 的節奏製作一段 40 秒、16:9 的產品發佈片。若我上載了自己的介面截圖、品牌標誌與成果素材，全片僅圍繞我的產品功能展開，嚴格保持原始介面排版、按鈕、文字與產品外觀清晰準確，絕不混入樣片中的跑鞋或灰模畫面；未上載額外素材時，預設示範 Qoder Video 如何把一張跑鞋相片變成環繞鏡頭。\n0–8 秒，白底大字裏嵌入原始素材，用一句話提出核心痛點，重讀詞帶動畫面變化（預設示例：「有了相片，另一邊怎樣拍？」）。\n8–12 秒，先直觀預演想要達成的目標效果或運動軌跡（預設跑鞋示例為灰模繞拍鞋頭，在正面停半拍）。\n12–24 秒，切進真實產品介面，跟隨游標放入素材、設定關鍵條件、按下觸發，逐步放大操作焦點區域並保留原有按鈕與清晰文字。\n24–36 秒，全屏展示成果並沿一致軌跡對齊切換，保持產品真實輪廓、顏色與光位穩定，再快速閃現兩個應用場景。\n36–40 秒，用一句短文案回應開頭，品牌標誌靜留兩秒，點擊聲踩準節拍，成果段落交由音樂推進。",
    "@launch.mp4 의 리듬을 따라 40초, 16:9 제품 소개 영상을 만든다. 내 UI 화면과 브랜드 로고, 결과물을 업로드하면 샘플 운동화나 회색 클레이 모델을 전혀 섞지 않고 내 제품 기능만 다루며 원래 UI 레이아웃과 버튼, 텍스트를 선명하게 유지한다. 추가 자료가 없을 때만 Qoder Video로 운동화 사진 한 장을 회전 촬영 영상으로 만드는 기본 예시를 시연한다.\n0–8초. 흰 배경의 큰 타이포그래피 안에 원본 자료를 넣고 핵심 질문을 던지며 강조 단어를 움직인다(기본 예시: “사진은 한 장인데 반대편은 어떻게 찍을까?”).\n8–12초. 목표로 하는 움직임이나 전후 변화를 직관적으로 미리 보여 준다(기본 운동화 예시: 회색 모델의 앞코 회전 경로와 정면 반 박자 정지).\n12–24초. 실제 화면에서 커서를 따라 자료 입력, 조건 지정, 실행 과정을 차례로 확대하며 원래 버튼과 글자를 또렷하게 보존한다.\n24–36초. 입력과 완성 결과를 전체 화면에서 매치컷으로 연결해 형태·색·조명을 안정적으로 유지하고 활용 장면 두 가지를 짧게 보여 준다.\n36–40초. 첫 질문에 짧은 한 문장으로 답하고 로고를 2초간 유지한다. 클릭음은 박자에 맞추고 결과 공개는 음악으로 이끈다.",
  ],
  catBrief: [
    "把 @cat.mp4 里的猫咪替换成我上传参考图中的角色或萌宠（未上传新图片时默认替换为黑白波斯猫）。保留原片的白色影棚布光、推拉俯拍运镜、分身站位、每次换装的鼓点卡点与原片配乐；严格保持新角色原本的头身比例、手脚底部造型、外轮廓与表面材质（如潮玩胶感、毛绒或宠物毛发），让角色按自身身体结构自然摇摆、转身和互动亮相，严禁露出原片的猫脚、猫耳、猫尾，也不要做四足爬行、舔爪等猫咪专属动作。",
    "Edit @cat.mp4: replace the cat in the video with the character or pet from my uploaded reference image (default to a tuxedo Persian cat if no extra image is provided). Keep the white studio lighting, zoom and overhead camera moves, multi-clone staging, beat-synced outfit cuts, and original music; strictly preserve the new character’s native head-to-body proportions, hand and foot shapes, silhouette, and surface material (vinyl figurine, plush, or fur), letting it sway, turn, and pose naturally for its own body structure—never show residual cat paws, cat ears, a cat tail, quadruped feline crawling, or paw-licking.",
    "將 @cat.mp4 裏的貓咪替換成我上載參考圖中的角色或萌寵（未上載新圖片時預設替換為黑白波斯貓）。保留原片的白色影樓布光、推拉俯拍運鏡、分身站位、每次換裝的鼓點卡點與原片配樂；嚴格保持新角色原本的頭身比例、手腳底部造型、外輪廓與表面材質（如潮玩膠感、毛絨或寵物毛髮），讓角色按自身身體結構自然搖擺、轉身與互動亮相，嚴禁露出原片的貓腳、貓耳、貓尾，亦不要做四足爬行、舔爪等貓咪專屬動作。",
    "@cat.mp4 원본 영상 속 고양이를 업로드한 참고 이미지의 캐릭터나 반려동물로 교체해 주세요(추가 이미지가 없으면 턱시도 페르시안 고양이로 교체). 하얀 스튜디오 조명, 줌과 하이앵글 카메라 워킹, 분신 배치, 박자에 맞춘 의상 전환과 원본 음악은 그대로 유지하되, 새 캐릭터 본연의 비율과 손발 모양, 실루엣, 표면 재질(피규어, 봉제 인형, 털 등)을 엄격히 지켜 캐릭터 고유의 신체 구조에 맞게 자연스럽게 흔들리고 포즈를 취하게 해 주세요. 원본의 고양이 발이나 귀, 꼬리가 드러나거나 네 발로 기고 앞발을 핥는 고양이 특유의 동작은 절대 나오지 않게 해 주세요.",
  ],
  shoeBrief: [
    "用全模态参考生成一个连贯的实拍镜头（8 秒、16:9）。优先锁定我新上传商品图（未上传新图时使用 @图1 的亮橙网眼跑鞋）原本的真实造型轮廓、配色结构、表面材质与细节纹理，绝不扭曲成其他款式；@视频1 仅参考相机的低机位运动轨迹、节奏与停点，绝不带入灰模材质、灰色地面或多余附件。商品稳稳静止在夜间深蓝塑胶跑道上，真实接地，背景场馆冷蓝灯光自然虚化：0–2 秒低角度贴地靠近前端，2–6 秒沿弧线平滑绕过正面到另一侧并产生跑道视差，6–8 秒减速停稳在侧面轮廓。主体不自行旋转或滑移，无多余人物与水印，配轻微掠风声并在停稳时落一声低频鼓点。",
    "Generate a single continuous live-action shot (8s, 16:9) with omni-reference. Lock onto my newly uploaded product photo (or the bright orange mesh running shoe in @图1 by default), strictly preserving its true silhouette, colorway, material texture, and structural details without morphing it into another product style; use @视频1 only for the low-angle camera motion trajectory, pacing, and stop points—never carry over the gray clay shader or gray floor. Keep the product stationary and grounded on a deep-blue night running track with soft stadium bokeh: 0–2s glide low toward the front, 2–6s arc smoothly around the front to the opposite side with track-line parallax, 6–8s ease to a steady side profile. No self-rotation, sliding, people, or watermarks; subtle rushing air ending on one deep drum hit.",
    "用全模態參考產生一個連貫的實拍鏡頭（8 秒、16:9）。優先鎖定我新上載商品圖（未上載新圖時使用 @图1 的亮橙網眼跑鞋）原本的真實造型輪廓、配色結構、表面材質與細節紋理，絕不扭曲成其他款式；@视频1 僅參考相機的低機位運動軌跡、節奏與停點，絕不帶入灰模材質、灰色地面或多餘附件。商品穩穩靜止在夜間深藍塑膠跑道上，真實接地，背景場館冷藍燈光自然虛化：0–2 秒低角度貼地靠近前端，2–6 秒沿弧線平滑繞過正面到另一側並產生跑道視差，6–8 秒減速停穩在側面輪廓。主體不自行旋轉或滑移，無多餘人物與水印，配輕微掠風聲並在停穩時落一聲低頻鼓點。",
    "멀티모달 참조로 하나의 연속된 실사 샷(8초, 16:9)을 생성해 주세요. 새로 업로드한 제품 사진(추가 이미지가 없으면 @图1 의 주황색 메쉬 러닝화) 본연의 실루엣, 색상, 소재 질감과 구조 디테일을 엄격히 유지하고 다른 디자인으로 변형하지 마세요. @视频1 은 카메라의 낮은 궤적과 리듬만 참고하며 회색 클레이 재질이나 회색 바닥은 절대 가져오지 마세요. 제품은 밤의 짙은 파란색 트랙 위에 단단히 고정되고 배경 조명은 부드럽게 흐려집니다. 0–2초 지면 가까이 전면으로 다가가고, 2–6초 호를 그리며 앞쪽을 돌아 반대편으로 이동하며 트랙 시차를 만들고, 6–8초 옆모습에서 안정적으로 멈춥니다. 제품 자체 회전이나 미끄러짐, 인물, 워터마크 없이 가벼운 바람 소리와 멈추는 순간의 묵직한 북소리 하나로 마무리해 주세요.",
  ],
  roommateBrief: [
    "拍一段 12 秒、16:9 雨夜温馨喜剧短片，一个连贯的实拍镜头贴地低机位呈现。优先以我上传参考图中的宠物或角色作为门内的原住民（未上传图片时默认为灰白长毛猫），全程保持该角色原本的体型比例、四肢特征与自然姿态，不套用其他动物的耳朵或尾巴动作；门外纸箱里的毛绒玩偶须做成与该主角外观配色同款的缝线纽扣眼布偶。0–3 秒，雨夜玄关暖灯在门底透出一线光，门外脚步声渐近，门内主角朝门边警觉侧听；3–8 秒，门缝渐亮，主角按自身原本形态前倾好奇探看；8–12 秒，房门推开，纸箱里露出同款静止不动的毛绒玩偶（前 8 秒不提前露出），画外温柔女声轻声说“你的室友到了”，最后半秒拍门内主角歪头打量布偶。保留雨声、脚步与开门声，无字幕与背景音乐。",
    "Film a 12-second 16:9 rainy-night comedy short in a single continuous live-action shot from a floor-level angle. Cast the pet or character from my uploaded reference image as the resident inside the door (default to a gray-and-white long-haired cat if no image is provided), preserving its true body proportions, limbs, and natural posture without borrowing another animal’s ear or tail habits; inside the cardboard box outside sits a completely still stitched-seam, button-eyed plush doll matching that resident’s exact look and colors. 0–3s, warm hallway light slips under the door as footsteps approach in the rain and the resident perks up; 3–8s, light widens in the crack as the resident leans forward attentively in its own natural stance; 8–12s, the door opens to reveal the stationary lookalike plush in the box (hidden for the first 8s) as a gentle off-screen female voice says warmly, \"Your new roommate is here,\" ending on the live resident tilting its head at the doll. Rain, footsteps, and door foley only; no subtitles or music.",
    "拍一段 12 秒、16:9 雨夜溫馨喜劇短片，一個連貫的實拍鏡頭貼地低機位呈現。優先以我上載參考圖中的寵物或角色作為門內的原住民（未上載圖片時預設為灰白長毛貓），全程保持該角色原本的體型比例、四肢特徵與自然姿態，不套用其他動物的耳朵或尾巴動作；門外紙箱裏的毛絨公仔須做成與該主角外觀配色同款的縫線鈕扣眼布偶。0–3 秒，雨夜玄關暖燈在門底透出一線光，門外腳步聲漸近，門內主角朝門邊警覺細聽；3–8 秒，門縫漸亮，主角按自身原本形態前傾好奇探看；8–12 秒，房門推開，紙箱裏露出同款靜止不動的毛絨公仔（前 8 秒不提前露出），畫外溫柔女聲用普通話輕聲說“你的室友到了”，最後半秒拍門內主角歪頭打量布偶。保留雨聲、腳步與開門聲，無字幕與背景音樂。",
    "바닥 가까이 낮은 시점의 하나의 연속된 실사 샷으로 12초, 16:9 비 오는 밤의 코미디 단편을 만들어 주세요. 업로드한 참고 이미지의 반려동물이나 캐릭터를 문 안쪽 주인공으로 삼고(이미지가 없으면 회백색 장모 고양이), 본연의 체형과 팔다리 구조, 자연스러운 자세를 유지하며 다른 동물의 귀나 꼬리 동작을 섞지 마세요. 문밖 상자 속 봉제 인형은 주인공과 똑같은 색상과 형태의 재봉선·단추 눈 인형으로 고정합니다. 0–3초 비 오는 밤 문틈 아래로 현관 불빛이 새어 들고 발소리가 가까워지면 주인공이 귀를 기울이고, 3–8초 문틈이 밝아지며 자기 몸짓대로 호기심 있게 다가가며, 8–12초 문이 열리자 정지해 있는 똑같은 봉제 인형이 드러나고(앞 8초간 비노출) 부드러운 여성 목소리가 \"새 룸메이트가 왔어\"라고 말한 뒤 주인공이 고개를 갸웃하며 끝납니다. 빗소리와 발소리, 문소리만 남기고 자막과 배경음악은 넣지 마세요.",
  ],
  sneezeBrief: [
    "拍一段 8 秒、9:16 节日暖光短片，一个连贯的实拍镜头固定低机位缓慢推近。优先以我上传参考图中的宠物或角色作为藏在树后的主角（未上传图片时默认为黄白柯基），全程严格保持该角色原本的五官比例、肢体特征与表面材质（如毛发、羽毛或潮玩胶感），按其自身原本形态自然探头互动，绝不给非犬类角色强加黑狗鼻、狗耳朵或小狗叫声。0–2 秒，壁炉暖光映着挂满红毛毡球与金铃铛的圣诞树，下层松枝轻轻晃动、铃铛微响，暂不露主角；2–4 秒，枝叶间先探出主角最具辨识度的局部，轻晃一下后发出贴合角色特质的小喷嚏或轻响；4–6 秒，松枝分开，主角探出完整面孔看向镜头，白色纸雪花纷纷飘落；6–8 秒，一片纸雪花落在主角前端，它好奇歪头定格，金铃轻响收尾，无字幕与水印。",
    "Film an 8-second 9:16 warm holiday short in a single continuous live-action shot, pushing in gently from a low angle. Feature the pet or character from my uploaded reference image hiding behind the tree (default to a golden-and-white Corgi if no image is provided); strictly keep its native facial proportions, limb structure, and surface material (fur, feathers, plush, or vinyl), letting it peek out naturally in character—never graft a dog nose, Corgi ears, or puppy sounds onto a non-dog subject. 0–2s, warm firelight glows on a Christmas tree with red felt balls and brass bells as lower branches rustle unseen; 2–4s, a signature tip of the character peeks between needles and lets out a cute character-appropriate little sneeze or squeak; 4–6s, branches part to reveal its full face as paper snowflakes drift down; 6–8s, a paper snowflake lands in front of it, it tilts its head toward the lens, and a soft bell chime closes with no text or watermarks.",
    "拍一段 8 秒、9:16 節日暖光短片，一個連貫的實拍鏡頭固定低機位緩慢推近。優先以我上載參考圖中的寵物或角色作為藏在樹後的主角（未上載圖片時預設為黃白哥基），全程嚴格保持該角色原本的五官比例、肢體特徵與表面材質（如毛髮、羽毛或潮玩膠感），按其自身原本形態自然探頭互動，絕不給非犬類角色強加黑狗鼻、狗耳朵或小狗叫聲。0–2 秒，壁爐暖光映着掛滿紅毛氈球與金鈴鐺的聖誕樹，下層松枝輕輕晃動、鈴鐺微響，暫不露主角；2–4 秒，枝葉間先探出主角最具辨識度的局部，輕晃一下後發出貼合角色特質的小噴嚏或輕響；4–6 秒，松枝分開，主角探出完整面孔望向鏡頭，白色紙雪花紛紛飄落；6–8 秒，一片紙雪花落在主角前端，牠好奇歪頭定格，金鈴輕響收尾，無字幕與水印。",
    "낮은 시점에서 천천히 다가가는 하나의 연속된 실사 샷으로 8초, 9:16 연말 단편을 촬영해 주세요. 업로드한 참고 이미지의 반려동물이나 캐릭터를 트리 뒤에 숨은 주인공으로 사용하고(이미지가 없으면 황백색 웰시코기), 캐릭터 본연의 이목구비 비율과 신체 구조, 표면 재질(털, 봉제, 피규어 등)을 엄격히 유지해 캐릭터답게 고개를 내밀도록 하며 강아지가 아닌 캐릭터에게 검은 개 코나 큰 귀, 강아지 소리를 억지로 입히지 마세요. 0–2초 벽난로 불빛 아래 붉은 펠트 볼과 금빛 방울이 달린 트리 아래쪽 가지가 살짝 흔들리고, 2–4초 가지 사이로 캐릭터의 특징적인 끝부분이 살짝 나온 뒤 귀여운 작은 재채기나 효과음을 내며, 4–6초 가지가 갈라지며 얼굴 전체가 드러나고 종이 눈송이가 흩날립니다. 6–8초 눈송이를 바라보며 고개를 갸웃하고 방울 소리로 깔끔하게 마무리합니다(자막·워터마크 없음).",
  ],
  iceBrief: [
    "拍一支 15 秒、9:16 的立体折纸贺卡实拍感动画。深酒红绒布桌面上留出干净大片留白，两侧垂落少量丝绒帷幔、右缘暖白螺旋烛火微颤，窗外是柔焦冷蓝雪夜与明月散景；桌面中央摆着一张象牙白磨砂厚卡纸立体贺卡。若我上传了地标、角色或产品参考图，请将其按低多边形手工折纸结构化作贺卡主景，严格保留原主体的标志性轮廓与配色特征，绝不贴平面照片或掺入无关生物特征；未上传参考图时，默认呈现冰蓝几何折纸松树、两只香槟金折纸驯鹿与宝石红纸雪橇。0–4 秒，贺卡沿折痕缓缓自启，纸树与主景立体弹起，精细卡纸纤维与折痕阴影清晰可见；4–9 秒，金色折纸元素轻抖洒出微光金粉，点亮整座卡面小剧场；9–15 秒，纸雪橇或折纸主角轻盈离纸升空，穿过推开的窗扉飞向月夜雪空，镜头稳留室内暖烛桌景。配清脆纸张翻折声、细碎星尘声与清亮铃音，无文字水印。",
    "Create a 15-second 9:16 pop-up paper greeting card animation with tactile studio cinematography. On a clean burgundy velvet table framed by soft curtains, flickering spiral candles on the right, and a snowy moonlit window bokeh behind, place an ivory matte cardstock pop-up card at center. If I uploaded a landmark, character, or product reference image, craft it as the low-poly folded-paper centerpiece while preserving its recognizable silhouette and signature colors in crisp cardstock facets (never paste a flat photo or mix unrelated animal anatomy); otherwise feature ice-blue geometric origami pines, two champagne-gold origami reindeer, and a ruby paper sleigh. 0–4s, the card opens by itself and the paper sculptures rise cleanly along sharp creases; 4–9s, golden paper figures shimmer with fine gold dust waking the miniature stage; 9–15s, the paper sleigh or centerpiece lifts off once and glides out the opening window into the moonlit snow while the camera stays inside by the warm candlelight. Crisp paper folds, delicate chime dust, and sleigh bells; no text or watermarks.",
    "拍一段 15 秒、9:16 的立體摺紙賀卡實拍感動畫。深酒紅絨布桌面上留出乾淨大片留白，兩側垂落少量絲絨帷幔、右緣暖白螺旋燭火微顫，窗外是柔焦冷藍雪夜與明月散景；桌面中央擺着一張象牙白磨砂厚卡紙立體賀卡。若我上載了地標、角色或產品參考圖，請將其按低多邊形手工摺紙結構化作賀卡主景，嚴格保留原主體的標誌性輪廓與配色特徵，絕不貼平面相片或摻入無關生物特徵；未上載參考圖時，預設呈現冰藍幾何摺紙松樹、兩隻香檳金摺紙馴鹿與寶石紅紙雪橇。0–4 秒，賀卡沿摺痕緩緩自啟，紙樹與主景立體彈起；4–9 秒，金色摺紙元素輕抖灑出微光金粉，點亮卡面小劇場；9–15 秒，紙雪橇或摺紙主角輕盈離紙升空，穿過推開的窗扉飛向月夜雪空，鏡頭穩留室內暖燭桌景。配清脆紙張翻摺聲、星塵輕響與清亮鈴音，無文字水印。",
    "15초, 9:16 분량의 입체 팝업 페이퍼 카드 애니메이션을 촬영해 주세요. 버건디 벨벳 테이블 위에 여백을 넉넉히 두고 오른쪽에는 흔들리는 촛불, 창밖에는 푸른 눈 내리는 달밤 보케를 배치한 뒤 중앙에 아이보리 매트 두꺼운 종이 팝업 카드를 놓습니다. 랜드마크나 캐릭터, 제품 이미지를 업로드했다면 본연의 실루엣과 대표 색상을 살린 로우폴리 종이접기 조형물로 카드 중앙을 구성하고(평면 사진을 그대로 붙이거나 다른 동물 형태를 섞지 않음), 이미지가 없으면 아이스블루 종이 나무와 샴페인 골드 종이 순록 두 마리, 루비색 종이 썰매를 등장시킵니다. 0–4초 카드가 스스로 열리며 접힌 선을 따라 종이 조형이 입체적으로 일어서고, 4–9초 금빛 가루가 흩날리며 카드 위 작은 무대를 깨운 뒤, 9–15초 종이 썰매가 한 번에 떠올라 열린 창밖 달밤으로 날아가고 카메라는 따뜻한 실내에 머뭅니다. 바스락거리는 종이 소리와 은은한 방울 소리를 맞추고 자막·워터마크는 넣지 마세요.",
  ],
  jazzBrief: [
    "午夜爵士｜雨巷亮灯。生成一条 10 秒 16:9 有声横屏 MV，整段一镜到底、只调用一次视频生成。将 @jazz-alley-first-frame.png 作为起始帧（若我额外上传了角色参考图，保持该角色原本的身材比例、四肢结构、穿搭材质与自然律动步态；未上传额外角色图时，沿用首帧穿姜黄西装、墨绿阔腿裤、戴米白礼帽的舞者），保留三渲二硬边光影、雨后小巷与湿砖倒影。同步生成 120 BPM、4/4 拍原创器乐 Swing Jazz（突出鼓点、低音提琴、钢琴切分与萨克斯应答，无人声），严格做到落步、鼓响、新霓虹亮起三者同步，已亮灯牌保持常亮并映入积水：\n0–2 秒：低机位正面后退，首帧霓虹全暗，随前四记底鼓与军鼓交替点亮左青绿店招、右玫红售货机、左琥珀雨棚灯带与右电蓝广告框；\n2–4 秒：轻快滑步踢起细小水花，右上斜排方灯箱按半秒一格蓝紫依次亮起，踩镲带动左窗小灯逐颗点亮；\n4–6 秒：萨克斯进入，主角顺畅转身打拍，镜头微升侧绕 20 度，远近招牌按底鼓左、军鼓右依次点亮；\n6–8 秒：鼓点滚奏带动两侧屋檐灯带追逐至前景，镜头回正低角度仰拍；\n8–10 秒：重拍落地定格，头顶圆形黑胶唱片招牌最后亮起洋红光并旋转，镜头拉远收稳，无切镜与字幕。",
    "Midnight Jazz | Neon Alley. Generate a 10-second 16:9 musical short in a single continuous shot with one video generation call, using @jazz-alley-first-frame.png as the opening frame (if I uploaded an additional character reference image, preserve that character’s native proportions, limb anatomy, outfit material, and natural groove; otherwise feature the dancer in the mustard suit, dark-green wide trousers, and cream fedora from the first frame), keeping the stylized cel-shaded hard shadows, rain-slick alley, and puddle reflections. Pair with 120 BPM 4/4 instrumental Swing Jazz (punchy drums, upright bass, syncopated piano, saxophone, no vocals) where every footstep, drum hit, and newly lit neon sign lock together and stay lit:\n0–2s: Low-angle backward track from unlit neon as alternating kick and snare hits light the teal left sign, magenta right vending machine, amber awning strip, and electric-blue right frame;\n2–4s: Crisp glide kicking tiny splashes while upper-right square lightboxes step up in blue-violet every half-second and hi-hats wake left window bulbs;\n4–6s: Saxophone enters on a smooth spin as the camera rises in a 20° arc and remaining alley signs light left-on-kick, right-on-snare;\n6–8s: Drum roll chases eave light strips toward the foreground as the camera returns to a low upward angle;\n8–10s: Final downbeat pose lights and spins the overhead magenta vinyl-record sign as the camera pulls back steadily—no cuts or subtitles.",
    "午夜爵士｜雨巷亮燈。產生一段 10 秒 16:9 有聲橫屏 MV，整段一鏡到底、只呼叫一次影片生成。將 @jazz-alley-first-frame.png 作為起始幀（若我額外上載了角色參考圖，保持該角色原本的身材比例、四肢結構、穿搭材質與自然律動步態；未上載額外角色圖時，沿用首幀穿薑黃西裝、墨綠闊腿褲、戴米白禮帽的舞者），保留三渲二硬邊光影、雨後小巷與濕磚倒影。同步產生 120 BPM、4/4 拍原創器樂 Swing Jazz（突出鼓點、低音提琴、鋼琴切分與色士風應答，無人聲），嚴格做到落步、鼓響、新霓虹亮起三者同步，已亮燈牌保持常亮並映入積水：\n0–2 秒：低機位正面後退，首幀霓虹全暗，隨前四記底鼓與軍鼓交替點亮左青綠店招、右玫紅售賣機、左琥珀雨棚燈帶與右電藍廣告框；\n2–4 秒：輕快滑步踢起細小水花，右上斜排方燈箱按半秒一格藍紫依次亮起，踩鈸帶動左窗小燈逐顆點亮；\n4–6 秒：色士風進入，主角順暢轉身打拍，鏡頭微升側繞 20 度，遠近招牌按底鼓左、軍鼓右依次點亮；\n6–8 秒：鼓點滾奏帶動兩側屋簷燈帶追逐至前景，鏡頭回正低角度仰拍；\n8–10 秒：重拍落地定格，頭頂圓形黑膠唱片招牌最後亮起洋紅光並旋轉，鏡頭拉遠收穩，無切鏡與字幕。",
    "미드나잇 재즈 | 빗골목의 불빛. 단 한 번의 동영상 생성으로 끊김 없는 원테이크 10초 16:9 뮤직비디오를 제작해 주세요. @jazz-alley-first-frame.png 를 시작 프레임으로 사용하되(추가 캐릭터 이미지를 업로드했다면 해당 캐릭터 본연의 신체 비율과 팔다리 구조, 의상 재질, 자연스러운 리듬 동작을 유지하고, 없으면 첫 프레임의 머스타드 수트와 짙은 녹색 와이드 팬츠, 중절모 댄서를 유지), 셀 셰이딩 강한 음영과 비 갠 골목의 물웅덩이 반사를 살립니다. 120 BPM 4/4박자 연주용 스윙 재즈(드럼, 콘트라베이스, 피아노, 색소폰, 보컬 없음)에 맞춰 발디딤·드럼 타격·네온 점등이 정확히 동시에 일어나고 켜진 간판은 계속 유지됩니다.\n0–2초: 네온이 꺼진 골목에서 낮은 시점으로 후진하며 킥과 스네어 박자에 맞춰 좌우 간판이 차례로 점등;\n2–4초: 가벼운 스텝으로 물방울을 튀기며 우측 상단 사각 조명과 좌측 창문 조명이 박자마다 점등;\n4–6초: 색소폰 진입과 함께 회전 동작, 카메라가 20도 측면 상승하며 골목 간판들이 좌우 교차 점등;\n6–8초: 드럼 롤을 따라 처마 라인 조명이 전경까지 번지고 로우 앵글로 복귀;\n8–10초: 마지막 강박 포즈와 함께 머리 위 마젠타 레코드 간판이 켜지며 회전하고 줌아웃으로 마무리(컷 전환·자막 없음).",
  ],
  spec: ["视频规格", "Output settings", "影片規格", "동영상 설정"],
  aspect: ["画幅", "Aspect ratio", "畫幅", "화면 비율"],
  quality: ["分辨率", "Resolution", "解像度", "해상도"],
  length: ["时长", "Duration", "時長", "길이"],
  autoLength: ["自动", "Auto", "自動", "자동"],
  confirmLength: ["确认视频时长", "Confirm video duration", "確認影片時長", "동영상 길이 확인"],
  confirmSpecs: ["确认生成规格", "Confirm video settings", "確認生成規格", "동영상 설정 확인"],
  seconds: ["{{value}} 秒", "{{value}}s", "{{value}} 秒", "{{value}}초"],
  sameLength: [
    "提示词和当前设置均为 {{value}}，按此时长生成视频吗？",
    "Your prompt and settings both specify {{value}}. Generate a video of this length?",
    "提示詞和目前設定均為 {{value}}，按此時長生成影片嗎？",
    "프롬프트와 현재 설정이 모두 {{value}}입니다. 이 길이로 동영상을 생성할까요?",
  ],
  differentLength: [
    "提示词中的时长与当前设置不同，请选择成片时长。",
    "Your prompt and settings differ. Choose the final video duration.",
    "提示詞中的時長與目前設定不同，請選擇成片時長。",
    "프롬프트와 현재 설정의 길이가 다릅니다. 최종 동영상 길이를 선택하세요.",
  ],
  multipleLengths: [
    "提示词中提到了多个时长，请选择成片时长。",
    "Your prompt mentions several durations. Choose the final video duration.",
    "提示詞中提到多個時長，請選擇成片時長。",
    "프롬프트에 여러 길이가 있습니다. 최종 동영상 길이를 선택하세요.",
  ],
  differentQuality: [
    "提示词中的分辨率与当前设置不同，请选择成片分辨率。",
    "The resolution in your prompt differs from the current setting. Choose the output resolution.",
    "提示詞中的解像度與目前設定不同，請選擇成片解像度。",
    "프롬프트의 해상도가 현재 설정과 다릅니다. 출력 해상도를 선택하세요.",
  ],
  multipleQualities: [
    "提示词中提到了多个分辨率，请选择成片分辨率。",
    "Your prompt mentions multiple resolutions. Choose the output resolution.",
    "提示詞中提到多個解像度，請選擇成片解像度。",
    "프롬프트에 여러 해상도가 있습니다. 출력 해상도를 선택하세요.",
  ],
  differentAspect: [
    "提示词中的画幅与当前设置不同，请选择成片画幅。",
    "The aspect ratio in your prompt differs from the current setting. Choose the output aspect ratio.",
    "提示詞中的畫幅與目前設定不同，請選擇成片畫幅。",
    "프롬프트의 화면 비율이 현재 설정과 다릅니다. 출력 화면 비율을 선택하세요.",
  ],
  multipleAspects: [
    "提示词中提到了多个画幅，请选择成片画幅。",
    "Your prompt mentions multiple aspect ratios. Choose the output aspect ratio.",
    "提示詞中提到多個畫幅，請選擇成片畫幅。",
    "프롬프트에 여러 화면 비율이 있습니다. 출력 화면 비율을 선택하세요.",
  ],
  differentFps: [
    "提示词中的帧率与当前设置不同，请选择成片帧率。",
    "The frame rate in your prompt differs from the current setting. Choose the output frame rate.",
    "提示詞中的幀率與目前設定不同，請選擇成片幀率。",
    "프롬프트의 프레임 속도가 현재 설정과 다릅니다. 출력 프레임 속도를 선택하세요.",
  ],
  multipleFps: [
    "提示词中提到了多个帧率，请选择成片帧率。",
    "Your prompt mentions multiple frame rates. Choose the output frame rate.",
    "提示詞中提到多個幀率，請選擇成片幀率。",
    "프롬프트에 여러 프레임 속도가 있습니다. 출력 프레임 속도를 선택하세요.",
  ],
  differentModel: [
    "提示词中的视频模型与当前设置不同，请选择生成模型。",
    "The video model in your prompt differs from the current setting. Choose the generation model.",
    "提示詞中的影片模型與目前設定不同，請選擇生成模型。",
    "프롬프트의 동영상 모델이 현재 설정과 다릅니다. 생성 모델을 선택하세요.",
  ],
  multipleModels: [
    "提示词中提到了多个视频模型，请选择生成模型。",
    "Your prompt mentions multiple video models. Choose the generation model.",
    "提示詞中提到多個影片模型，請選擇生成模型。",
    "프롬프트에 여러 동영상 모델이 있습니다. 생성 모델을 선택하세요.",
  ],
  currentLength: ["当前设置", "Current setting", "目前設定", "현재 설정"],
  cancel: ["取消", "Cancel", "取消", "취소"],
  confirmSend: ["确认发送", "Confirm and send", "確認傳送", "확인 후 전송"],
  model: ["视频模型", "Video model", "影片模型", "동영상 모델"],
  add: ["添加参考素材", "Add reference", "加入參考素材", "참고 자료 추가"],
  remove: ["移除素材", "Remove reference", "移除素材", "자료 삭제"],
  story: ["分镜脚本", "Storyboard", "分鏡腳本", "스토리보드"],
  generate: ["生成视频", "Generate video", "生成影片", "동영상 생성"],
  running: ["正在云端生成视频", "Rendering video in cloud", "正在雲端合成影片", "클라우드에서 동영상 생성 중"],
  stop: ["停止生成", "Stop", "停止生成", "생성 중지"],
  stopping: ["终止中…", "Stopping…", "終止中…", "중지 중…"],
  stopped: ["已终止当前轮云端生成", "Cloud generation stopped", "已終止目前雲端產生", "클라우드 생성이 중지되었습니다"],
  retry: ["继续生成", "Resume generation", "繼續產生", "생성 계속"],
  resuming: ["正在继续…", "Resuming…", "正在繼續…", "재개 중…"],
  editRetry: ["修改要求后继续", "Edit instructions", "修改要求後繼續", "요구 사항 수정"],
  startOverNew: ["从头制作 · 新草稿", "Start over in new draft", "從頭製作 · 新草稿", "새 초안으로 시작"],
  recoveryHint: ["继续时会优先复用云端已有分镜与镜头；若要从头制作，请打开新草稿。", "Resuming reuses valid shots in the cloud; open a new draft to start from scratch.", "繼續時會優先沿用雲端已有分鏡與鏡頭；若要從頭製作，請開啟新草稿。", "계속하면 기존 샷을 우선 재사용합니다. 처음부터 만들려면 새 초안을 여세요."],
  sessionClosedHint: ["此会话已关闭，可打开新草稿重新发起。", "Session closed. Open a new draft to start over.", "此工作階段已關閉，可開啟新草稿。", "종료된 세션입니다. 새 초안을 여세요."],
  failed: ["云端视频生成未完成", "Cloud video generation failed", "雲端影片產生未完成", "클라우드 비디오 생성 실패"],
  ready: ["视频已生成", "Video ready", "影片已生成", "동영상 완성"],
  open: ["在放映厅打开", "Open in cinema", "在放映廳開啟", "상영관에서 열기"],
  save: ["下载视频", "Download", "下載影片", "다운로드"],
  version: ["版本", "Version", "版本", "버전"],
  mediaError: ["视频流连接异常，可点击重新加载或保存到本地播放", "Stream failed to load — reload or download locally", "影片串流連線異常，可重新載入或儲存至本機播放", "스트림 연결 실패 — 새로고침하거나 로컬에 저장해 재생하세요"],
  again: ["重新加载", "Reload", "重新載入", "새로고침"],
  theme: ["切换亮暗主题", "Toggle theme", "切換亮暗主題", "테마 전환"],
  displayInline: ["切换为内嵌视图", "Switch to inline card", "切換為內嵌檢視", "인라인 보기로 전환"],
  displayFullscreen: ["展开为全屏工作台", "Expand to fullscreen studio", "展開為全螢幕工作台", "전체 스튜디오로 확장"],
  search: ["搜索创作", "Search projects", "搜尋創作", "작업 검색"],
  empty: ["暂无匹配的视频创作任务", "No matching video projects", "暫無匹配的影片創作任務", "일치하는 동영상 작업이 없습니다"],
  focus: ["展开播放器 (F)", "Expand player (F)", "展開播放器 (F)", "플레이어 확장 (F)"],
  play: ["播放", "Play", "播放", "재생"],
  pause: ["暂停", "Pause", "暫停", "일시 정지"],
  seek: ["播放进度", "Playback position", "播放進度", "재생 위치"],
  fullscreen: ["全屏放映", "Full screen", "全螢幕放映", "전체 화면"],
  exit: ["退出全屏", "Exit full screen", "退出全螢幕", "전체 화면 종료"],
  fps: ["帧率", "Frame rate", "幀率", "프레임 속도"],
  gatewayPlaceholder: ["网关地址（可选覆盖）", "Custom gateway URL (optional)", "閘道位址（可選覆蓋）", "게이트웨이 URL (선택 사항)"],
  patPlaceholder: ["输入 pt-… PAT 或 sk-… 覆盖默认登录态", "Enter pt-… PAT or sk-… SA key override", "輸入 pt-… PAT 或 sk-… 覆蓋預設登入狀態", "pt-… PAT 또는 sk-… 키 입력"],
  saveAuth: ["保存凭据", "Save token", "儲存憑據", "자격 증명 저장"],
  clearAuth: ["恢复默认登录态", "Clear override", "恢復預設登入態", "기본 로그인 복원"],
  dismiss: ["关闭", "Dismiss", "關閉", "닫기"],
  sinceProgress: ["距上次进展", "Since last progress", "距上次進度更新", "마지막 진행 이후"],
  watchdogTier1: ["仍在等待云端更新，可继续等待。", "Still waiting for a cloud update.", "仍在等待雲端更新，可繼續等待。", "클라우드 업데이트를 기다리고 있습니다."],
  watchdogTier2: ["较长时间没有新进展，长镜头可能需要更多时间。可继续等待或查看云端实况。", "No recent progress. Long shots may take more time. Keep waiting or check Cloud activity.", "較長時間沒有新進度，長鏡頭可能需要更多時間。可繼續等待或查看雲端實況。", "최근 진행 상황이 없습니다. 긴 장면은 시간이 더 걸릴 수 있습니다."],
  pollHiccup: ["云端状态同步出现短暂网络波动，正在后台自动重连…", "Transient network hiccup while syncing cloud status — reconnecting…", "雲端狀態同步出現短暫網路波動，正在背景自動重連…", "클라우드 상태 동기화 중 일시적인 지연 발생 — 자동 재연결 중…"],
  hue: ["色相", "Hue", "色相", "색조"],
  saturation: ["饱和度", "Saturation", "飽和度", "채도"],
  brightness: ["明度", "Brightness", "明度", "명도"],
  hex: ["十六进制", "Hex", "十六進位", "HEX"],
  invalidColor: ["请输入有效的十六进制颜色", "Enter a valid hex color", "請輸入有效的十六進位顏色", "유효한 HEX 색상을 입력하세요"],
} as const

export const originalBriefs: Record<string, never> = {}

export type StringKey = keyof typeof strings | keyof typeof originalBriefs

const LOCALES: readonly StudioLocale[] = ["zh", "en", "zh-HK", "ko-KR"]

export function registerVideoText(instance: I18n) {
  for (const [index, language] of LOCALES.entries()) {
    const translated = Object.entries(strings).map(([key, values]) => [key, values[index]])
    instance.addResourceBundle(
      language,
      "videoStudio",
      { ...Object.fromEntries(translated), ...originalBriefs },
      true,
      true,
    )
  }
}

export const studioI18n: I18n = i18next.createInstance()
void studioI18n.use(initReactI18next).init({
  lng: "zh",
  fallbackLng: "zh",
  defaultNS: "videoStudio",
  interpolation: { escapeValue: false },
  resources: {},
})
registerVideoText(studioI18n)

export function useVideoText() {
  const { t } = useTranslation("videoStudio", { i18n: studioI18n })
  return useCallback((key: StringKey, values?: { value: string }) => t(key, values), [t])
}

export function normLang(raw?: string | null): StudioLocale | "" {
  const s = String(raw || "").trim().replace(/_/g, "-").toLowerCase()
  if (!s) return ""
  if (/^zh-(?:hant(?:-|$)|hk|mo|tw)/.test(s)) return "zh-HK"
  if (s === "ko" || s.startsWith("ko-")) return "ko-KR"
  if (s.startsWith("zh")) return "zh"
  if (s.startsWith("en")) return "en"
  if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(s)) return "en"
  return ""
}

export function L4(locale: StudioLocale, zh: string, en: string, zhHK: string, koKR: string): string {
  if (locale === "en") return en
  if (locale === "zh-HK") return zhHK
  if (locale === "ko-KR") return koKR
  return zh
}

const SERVER_DIRECT_MAP: Record<string, [string, string, string]> = {
  "分镜与脚手架": ["Storyboard & setup", "分鏡與腳手架", "스토리보드"],
  "镜头与序列帧": ["Shots & frames", "鏡頭與序列幀", "장면과 프레임"],
  "多轨剪辑抽检": ["Editing & review", "多軌剪輯抽檢", "편집 검토"],
  "编码封装交付": ["Encode & deliver", "編碼封裝交付", "인코딩 및 전달"],
  "步骤": ["Step", "步驟", "단계"],
  "编写": ["Write", "編寫", "작성"],
  "渲染": ["Render", "渲染", "렌더링"],
  "检视帧": ["Inspect frame", "檢視幀", "프레임 검사"],
  "交付": ["Delivery", "交付", "전달"],
}

export function trText(raw: string | undefined | null, locale: StudioLocale): string {
  const s = String(raw ?? "")
  if (!s || locale === "zh") return s

  if (s.includes(" · ")) {
    const parts = s.split(" · ")
    if (parts.length > 1) return parts.map((p) => trText(p, locale)).join(" · ")
  }

  const direct = SERVER_DIRECT_MAP[s]
  if (direct) {
    return locale === "en" ? direct[0] : locale === "zh-HK" ? direct[1] : direct[2]
  }

  const parQueued = /^VideoGen 多镜并行渲染中（并行 (\d+) 镜[，· ]+排队 (\d+) 镜[，· ]+已完成 (\d+\/\d+) 镜）$/u.exec(s)
  if (parQueued) {
    const [, act, q, done] = parQueued
    return L4(
      locale,
      s,
      `VideoGen parallel rendering (${act} active, ${q} queued, ${done} done)`,
      `VideoGen 多鏡並行渲染中（並行 ${act} 鏡，排隊 ${q} 鏡，已完成 ${done} 鏡）`,
      `VideoGen 멀티샷 병렬 렌더링 중 (병렬 ${act}샷, 대기 ${q}샷, ${done} 완료)`,
    )
  }

  const parActive = /^VideoGen 多镜并行渲染中（并行 (\d+) 镜[，· ]+已完成 (\d+\/\d+) 镜）$/u.exec(s)
  if (parActive) {
    const [, act, done] = parActive
    return L4(
      locale,
      s,
      `VideoGen parallel rendering (${act} active, ${done} shots done)`,
      `VideoGen 多鏡並行渲染中（並行 ${act} 鏡，已完成 ${done} 鏡）`,
      `VideoGen 멀티샷 병렬 렌더링 중 (병렬 ${act}샷, ${done} 샷 완료)`,
    )
  }

  const parTail = /^VideoGen 多镜并行渲染中（最后 1 镜收尾[，· ]+已完成 (\d+\/\d+) 镜）$/u.exec(s)
  if (parTail) {
    const [, done] = parTail
    return L4(
      locale,
      s,
      `VideoGen parallel rendering (final shot active, ${done} shots done)`,
      `VideoGen 多鏡並行渲染中（最後 1 鏡收尾，已完成 ${done} 鏡）`,
      `VideoGen 멀티샷 병렬 렌더링 중 (마지막 1샷 진행, ${done} 샷 완료)`,
    )
  }

  return s
}

export function normRes(raw?: string | null, fallback = "720P"): string {
  const s = String(raw || "").trim().toUpperCase()
  if (s === "1080P" || s === "1080") return "1080P"
  if (s === "480P" || s === "480") return "480P"
  if (s === "720P" || s === "720") return "720P"
  return fallback
}

export function fmtCredits(val?: number | string | null): string {
  if (val === null || val === undefined || val === "") return ""
  const n = Number(val)
  if (!Number.isFinite(n) || n < 0) return ""
  if (n === 0) return "0"
  if (n >= 100) return n.toFixed(1).replace(/\.0$/, "")
  if (n >= 1) return n.toFixed(2).replace(/\.?0+$/, "")
  return n.toFixed(4).replace(/\.?0+$/, "")
}

export function fmtBytes(bytes?: number | null): string {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n <= 0) return ""
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

export function fmtLocalTime(iso?: string | null, hostTimeZone?: string): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(5, 16).replace("T", " ")
  if (hostTimeZone && typeof Intl !== "undefined" && Intl.DateTimeFormat) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: hostTimeZone,
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(d)
      const map: Record<string, string> = {}
      for (const p of parts) map[p.type] = p.value
      const hh = map.hour === "24" ? "00" : map.hour
      if (map.month && map.day && hh && map.minute) return `${map.month}-${map.day} ${hh}:${map.minute}`
    } catch {
      /* fallback */
    }
  }
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function fmtMessageTime(iso?: string | null, hostTimeZone?: string): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  if (hostTimeZone && typeof Intl !== "undefined" && Intl.DateTimeFormat) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: hostTimeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(d)
      const map: Record<string, string> = {}
      for (const p of parts) map[p.type] = p.value
      const hh = map.hour === "24" ? "00" : map.hour
      if (map.year && map.month && map.day && hh && map.minute) {
        return `${map.year}-${map.month}-${map.day} ${hh}:${map.minute}`
      }
    } catch {
      /* fallback */
    }
  }
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}
