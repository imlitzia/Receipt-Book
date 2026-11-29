/* Receipt Book: turns text read from a receipt photo into expense fields.
   Works on Japanese and English receipts. Pure functions, no network.
   Input is either plain text or the OCR engine's boxes ({text, box:{points}}), which
   lets it rebuild the receipt's rows so item names and prices line up. */
(function (root) {
  'use strict';

  var CJK = '぀-ヿ㐀-鿿ｦ-ﾟ';
  var LETTER = new RegExp('[A-Za-z' + CJK + ']');
  var LETTERS = new RegExp('[A-Za-z' + CJK + ']', 'g');
  var CATS = ['Groceries', 'Eating out', 'Transport', 'Shopping', 'Home & utilities', 'Health',
    'Fun & hobbies', 'Bills & subscriptions', 'Travel', 'Other'];

  /* Known shops: [display name, category, ...names as printed] */
  var SHOPS = [
    ['セブン-イレブン', 'Eating out', 'セブンイレブン', 'セブン-イレブン', '7-ELEVEN', 'SEVEN-ELEVEN', 'SEVENELEVEN', '7ELEVEN'],
    ['ローソン', 'Eating out', 'ローソン', 'LAWSON', 'ナチュラルローソン', 'ローソンストア100'],
    ['ファミリーマート', 'Eating out', 'ファミリーマート', 'FAMILYMART', 'ファミマ'],
    ['ミニストップ', 'Eating out', 'ミニストップ', 'MINISTOP'],
    ['デイリーヤマザキ', 'Eating out', 'デイリーヤマザキ'],
    ['NewDays', 'Eating out', 'NEWDAYS', 'ニューデイズ'],
    ['セイコーマート', 'Eating out', 'セイコーマート'],
    ['スターバックス', 'Eating out', 'スターバックス', 'STARBUCKS'],
    ['ドトールコーヒー', 'Eating out', 'ドトール', 'DOUTOR'],
    ['タリーズコーヒー', 'Eating out', 'タリーズ', "TULLY'S", 'TULLYS'],
    ['コメダ珈琲店', 'Eating out', 'コメダ珈琲', 'コメダ'],
    ['エクセルシオール カフェ', 'Eating out', 'エクセルシオール'],
    ['マクドナルド', 'Eating out', 'マクドナルド', "MCDONALD'S", 'MCDONALDS'],
    ['モスバーガー', 'Eating out', 'モスバーガー', 'MOSBURGER'],
    ['ケンタッキー', 'Eating out', 'ケンタッキー', 'KFC'],
    ['すき家', 'Eating out', 'すき家'],
    ['吉野家', 'Eating out', '吉野家'],
    ['松屋', 'Eating out', '松屋'],
    ['なか卯', 'Eating out', 'なか卯'],
    ['サイゼリヤ', 'Eating out', 'サイゼリヤ', 'SAIZERIYA'],
    ['ガスト', 'Eating out', 'ガスト'],
    ['デニーズ', 'Eating out', 'デニーズ', "DENNY'S"],
    ['ロイヤルホスト', 'Eating out', 'ロイヤルホスト'],
    ['ジョナサン', 'Eating out', 'ジョナサン'],
    ['バーミヤン', 'Eating out', 'バーミヤン'],
    ['スシロー', 'Eating out', 'スシロー'],
    ['くら寿司', 'Eating out', 'くら寿司'],
    ['はま寿司', 'Eating out', 'はま寿司'],
    ['かっぱ寿司', 'Eating out', 'かっぱ寿司'],
    ['丸亀製麺', 'Eating out', '丸亀製麺'],
    ['富士そば', 'Eating out', '富士そば'],
    ['てんや', 'Eating out', '天丼てんや', 'てんや'],
    ['CoCo壱番屋', 'Eating out', 'COCO壱番屋', 'ココイチ', '壱番屋'],
    ['大戸屋', 'Eating out', '大戸屋'],
    ['やよい軒', 'Eating out', 'やよい軒'],
    ['日高屋', 'Eating out', '日高屋'],
    ['餃子の王将', 'Eating out', '餃子の王将', '王将'],
    ['一蘭', 'Eating out', '一蘭'],
    ['鳥貴族', 'Eating out', '鳥貴族'],
    ['磯丸水産', 'Eating out', '磯丸水産'],
    ['ミスタードーナツ', 'Eating out', 'ミスタードーナツ', 'ミスド'],
    ['サーティワン', 'Eating out', 'サーティワン'],
    ['イオン', 'Groceries', 'イオン', 'AEON', 'イオンスタイル'],
    ['マックスバリュ', 'Groceries', 'マックスバリュ', 'MAXVALU'],
    ['まいばすけっと', 'Groceries', 'まいばすけっと'],
    ['西友', 'Groceries', '西友', 'SEIYU'],
    ['イトーヨーカドー', 'Groceries', 'イトーヨーカドー', 'ヨーカドー'],
    ['ライフ', 'Groceries', 'ライフ'],
    ['サミット', 'Groceries', 'サミット'],
    ['オーケー', 'Groceries', 'オーケー', 'OKストア'],
    ['成城石井', 'Groceries', '成城石井'],
    ['紀ノ国屋', 'Groceries', '紀ノ国屋'],
    ['東急ストア', 'Groceries', '東急ストア'],
    ['京王ストア', 'Groceries', '京王ストア'],
    ['いなげや', 'Groceries', 'いなげや'],
    ['マルエツ', 'Groceries', 'マルエツ'],
    ['ヤオコー', 'Groceries', 'ヤオコー'],
    ['ベルク', 'Groceries', 'ベルク'],
    ['コープ', 'Groceries', 'コープ', '生協', 'COOP', 'CO-OP'],
    ['業務スーパー', 'Groceries', '業務スーパー'],
    ['肉のハナマサ', 'Groceries', 'ハナマサ'],
    ['ロピア', 'Groceries', 'ロピア'],
    ['ビッグ・エー', 'Groceries', 'ビッグ・エー', 'ビッグエー'],
    ['カルディ', 'Groceries', 'カルディ', 'KALDI'],
    ['コストコ', 'Groceries', 'コストコ', 'COSTCO'],
    ['マツモトキヨシ', 'Health', 'マツモトキヨシ', 'マツキヨ', 'MATSUKIYO'],
    ['ココカラファイン', 'Health', 'ココカラファイン', 'ココカラ'],
    ['ウエルシア', 'Health', 'ウエルシア', 'WELCIA'],
    ['スギ薬局', 'Health', 'スギ薬局'],
    ['ツルハドラッグ', 'Health', 'ツルハ'],
    ['サンドラッグ', 'Health', 'サンドラッグ'],
    ['ダイコクドラッグ', 'Health', 'ダイコクドラッグ'],
    ['トモズ', 'Health', 'トモズ'],
    ['クリエイト', 'Health', 'クリエイトSD', 'クリエイト'],
    ['コスモス薬品', 'Health', 'ドラッグストアコスモス', 'コスモス'],
    ['ユニクロ', 'Shopping', 'ユニクロ', 'UNIQLO'],
    ['2nd STREET', 'Shopping', '2NDSTREET', 'セカンドストリート'],
    ['ハードオフ', 'Shopping', 'ハードオフ', 'HARDOFF', 'オフハウス'],
    ['しまむら', 'Shopping', 'しまむら'],
    ['ベイシア', 'Groceries', 'ベイシア', 'BEISIA'],
    ['ヤオコー', 'Groceries', 'YAOKO'],
    ['カインズ', 'Home & utilities', 'カインズ', 'CAINZ'],
    ['コメリ', 'Home & utilities', 'コメリ'],
    ['GU', 'Shopping', 'ジーユー', 'GU'],
    ['無印良品', 'Shopping', '無印良品', 'MUJI'],
    ['ダイソー', 'Shopping', 'ダイソー', 'DAISO'],
    ['セリア', 'Shopping', 'セリア', 'SERIA'],
    ['キャンドゥ', 'Shopping', 'キャンドゥ'],
    ['3COINS', 'Shopping', '3COINS', 'スリーコインズ'],
    ['ニトリ', 'Home & utilities', 'ニトリ', 'NITORI'],
    ['ビックカメラ', 'Shopping', 'ビックカメラ', 'BICCAMERA'],
    ['ヨドバシカメラ', 'Shopping', 'ヨドバシ', 'YODOBASHI'],
    ['ヤマダ電機', 'Shopping', 'ヤマダ電機', 'ヤマダデンキ'],
    ['ケーズデンキ', 'Shopping', 'ケーズデンキ'],
    ['ドン・キホーテ', 'Shopping', 'ドン・キホーテ', 'ドンキホーテ', 'ドンキ', 'MEGAドン'],
    ['ロフト', 'Shopping', 'ロフト', 'LOFT'],
    ['ハンズ', 'Shopping', '東急ハンズ', 'ハンズ'],
    ['紀伊國屋書店', 'Fun & hobbies', '紀伊國屋書店', '紀伊国屋書店'],
    ['TSUTAYA', 'Fun & hobbies', 'TSUTAYA', '蔦屋'],
    ['ブックオフ', 'Fun & hobbies', 'ブックオフ', 'BOOKOFF'],
    ['TOHOシネマズ', 'Fun & hobbies', 'TOHOシネマズ'],
    ['JR東日本', 'Transport', 'JR東日本'],
    ['東京メトロ', 'Transport', '東京メトロ'],
    ['ENEOS', 'Transport', 'ENEOS', 'エネオス'],
    ['出光', 'Transport', '出光', 'IDEMITSU', 'アポロステーション'],
    ['コスモ石油', 'Transport', 'コスモ石油'],
    ['タイムズ', 'Transport', 'タイムズ', 'TIMES'],
    ["Trader Joe's", 'Groceries', 'TRADERJOE'],
    ['Whole Foods', 'Groceries', 'WHOLEFOODS'],
    ['Walmart', 'Groceries', 'WALMART'],
    ['Target', 'Shopping', 'TARGET']
  ];

  var CAT_WORDS = [
    ['Eating out', /レストラン|食堂|カフェ|珈琲|コーヒー|喫茶|居酒屋|ラーメン|らーめん|拉麺|寿司|鮨|焼肉|定食|そば|うどん|酒場|ダイニング|キッチン|ビストロ|ピザ|バーガー|cafe|coffee|restaurant|bistro|diner|grill|pizza|burger/i],
    ['Groceries', /スーパー|マーケット|青果|精肉|鮮魚|食品館|supermarket|grocery|market/i],
    ['Transport', /タクシー|交通|鉄道|バス|駐車|パーキング|ガソリン|給油|乗車券|切符|taxi|parking|fuel|gasoline|railway|metro|transit/i],
    ['Health', /薬局|ドラッグ|病院|医院|クリニック|歯科|調剤|pharmacy|drug|clinic|hospital|dental/i],
    ['Home & utilities', /電気料金|ガス料金|水道|ホームセンター|家具|utility|hardware/i],
    ['Travel', /ホテル|旅館|航空|宿泊|hotel|airline|airport/i],
    ['Fun & hobbies', /書店|本屋|映画|シネマ|カラオケ|ゲーム|美術館|博物館|cinema|theater|theatre|bookstore|museum|karaoke/i],
    ['Shopping', /衣料|ファッション|電器|雑貨|百貨店|家電|apparel|clothing|electronics|department/i]
  ];

  var FOOD = /(野菜|レタス|キャベツ|きゃべつ|きやべつ|白菜|大根|玉ねぎ|たまねぎ|人参|にんじん|じゃがいも|トマト|きゅうり|なす|ピーマン|ほうれん草|ブロッコリー|もやし|ねぎ|しめじ|えのき|椎茸|しいたけ|バナナ|りんご|みかん|いちご|肉|豚|牛|鶏|若どり|ムネ|もも|ひき肉|鮭|魚|刺身|まぐろ|さば|牛乳|ヨーグルト|チーズ|卵|たまご|玉子|パン|米|こめ|ひとめぼれ|コシヒカリ|豆腐|納豆|味噌|醤油|麺|うどん|そば|パスタ)/;

  /* The reading engine sometimes answers with Chinese character forms. */
  var SIMP = {'对':'対','费':'費','值':'値','话':'話','录':'録','计':'計','现':'現','银':'銀','预':'預','钱':'銭','动':'動',
    '张':'張','个':'個','门':'門','东':'東','车':'車','说':'説','时':'時','间':'間','页':'頁','员':'員','买':'買',
    '卖':'売','发':'発','号':'号','电':'電','贝':'貝','价':'価','额':'額','税':'税','种':'種','样':'様','应':'応','关':'関',
    '实':'実','经':'経','营':'営','业':'業','务':'務','产':'産','区':'区','乐':'楽','鸡':'鶏','鱼':'魚','肉':'肉',
    '饭':'飯','汤':'湯','茶':'茶','烧':'焼','炸':'揚','饮':'飲','酱':'醤','盐':'塩','蔬':'蔬','菜':'菜','钟':'鐘','点':'点',
    '总':'総','签':'署','领':'領','书':'書','证':'証','让':'譲','觉':'覚','杂':'雑','货':'貨','药':'薬','码':'碼','补':'補',
    '帐':'帳','单':'単','数':'数','两':'両','广':'広','场':'場','楼':'楼','层':'層','馆':'館','园':'園','岛':'島','县':'県',
    '丽':'麗','线':'線','红':'紅','绿':'緑','黄':'黄','冻':'凍','卷':'巻','纸':'紙','袋':'袋','缩':'縮','细':'細','条':'条',
    '鲜':'鮮','虾':'海老','蛋':'卵','剂':'剤','乳':'乳','携':'携','带':'帯','压':'圧','剪':'剪','错':'錯','软':'軟'};

  function toHalf(s) {
    return String(s).replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/　/g, ' ').replace(/[￥]/g, '¥').replace(/[−–—‐]/g, '-').replace(/[･・]/g, '・');
  }

  function cleanLine(line) {
    var l = toHalf(String(line).normalize('NFKC'));
    l = l.replace(/[一-鿿]/g, function (c) { return SIMP[c] || c; });
    // A long-vowel mark read as the kanji 一 (one) between kana: ら一めん → らーめん
    l = l.replace(/([぀-ヿ])[一ー－](?=[぀-ヿ])/g, '$1ー').replace(/([゠-ヿ])一/g, '$1ー');
    // OCR often puts spaces between Japanese characters; join them.
    l = l.replace(new RegExp('([' + CJK + '])\\s+(?=[' + CJK + '])', 'g'), '$1');
    // ¥ is often read as "Y", "V" or "\" right before digits.
    l = l.replace(/(^|[\s:(*])[YV\\](?=\s?\d)/g, '$1¥');
    // Thousands split by OCR: "1, 540", "1 ,540", "¥1 540" → 1,540
    l = l.replace(/(\d)\s*[,.]\s+(?=\d{3}(?!\d))/g, '$1,').replace(/(\d)\s+[,.]\s*(?=\d{3}(?!\d))/g, '$1,');
    l = l.replace(/([¥$€£]\s?\d{1,3})\s(?=\d{3}(?![\d.,]))/g, '$1,').replace(/(\d{1,3})\s(?=\d{3}\s?円)/g, '$1,');
    // Date glued to time: 2026/11/2218:05 → 2026/11/22 18:05
    l = l.replace(/(\b\d{1,2}\/\d{1,2}\/20\d{2})(?=\d{1,2}:\d{2})/g, '$1 ');
    l = l.replace(/(\d{4}\s?[\/.年-]\s?\d{1,2}\s?[\/.月-]\s?\d{2}\s?日?(?:\([^)]*\))?)(?=\d{1,2}:\d{2})/g, '$1 ');
    return l.replace(/\s+/g, ' ').trim();
  }

  var MONEY_SRC = '([-△▲]\\s?)?([¥$€£]\\s?)?(\\d{1,3}(?:[,.]\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)(?![\\d.,])(?!\\s?(?:kg|g\\b|ml|mL|cm|mm|l\\b|L\\b|本|枚|入|袋|パック|号|cc|個|点|コ|足|組|切|粒|錠|包|m\\b|m3|kWh|人))(\\s?円)?';

  /* Remove things that look like numbers but are not money. */
  function stripNonMoney(l) {
    return l
      .replace(/(20\d{2}|令和\s?\d{1,2}|R\s?\d{1,2})\s*[年\/.\-]\s*\d{1,2}\s*[月\/.\-]\s*\d{1,2}\s*日?/g, ' ')
      .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日/g, ' ')
      .replace(/\b\d{2}[\/.]\d{1,2}[\/.]\d{1,2}\b/g, ' ')
      .replace(/\d{1,2}\s*[:時]\s*\d{2}(\s*[:分]\s*\d{2})?/g, ' ')
      .replace(/\(?\d{2,4}\)?[\-\s]\d{2,4}-\d{3,4}/g, ' ')
      .replace(/\bT\s?\d{13}\b/g, ' ')
      .replace(/\d+(\.\d+)?\s*%/g, ' ')
      .replace(/[x×X＊*]\s*\d{1,3}\s*(個|点|コ)?(?=\s|$)/g, ' ')
      .replace(/@\s*¥?\s*\d[\d,]*/g, ' ')
      .replace(/\d{1,3}\s*(個|点|コ|品|ヶ)/g, ' ')
      .replace(/No\.?\s*\d+|#\s*\d+|レジ\s*\d+|責\s*\d+|担当\s*\d+/gi, ' ');
  }

  function toNumber(tok) {
    var neg = /^\s*[-△▲]/.test(tok);
    var t = tok.replace(/[^\d.,]/g, '');
    if (!t) return null;
    var n;
    if (/^\d{1,3}([.,]\d{3})+$/.test(t)) n = parseFloat(t.replace(/[.,]/g, ''));
    else if (/^\d+[.,]\d{1,2}$/.test(t)) n = parseFloat(t.replace(',', '.'));
    else if (/^\d+$/.test(t)) n = parseInt(t, 10);
    else n = parseFloat(t.replace(/,/g, ''));
    if (!isFinite(n)) return null;
    return neg ? -n : n;
  }

  /* Money amounts on a line, left to right. */
  function amounts(line) {
    var l = stripNonMoney(line), out = [], m, re = new RegExp(MONEY_SRC, 'g');
    while ((m = re.exec(l))) {
      if (m[3].replace(/\D/g, '').length > 8) continue;
      var v = toNumber((m[1] || '') + m[3]);
      if (v === null) continue;
      out.push({ v: v, sym: !!(m[2] || m[4]), end: m.index + m[0].length, len: l.length });
    }
    return out;
  }
  function lastAmount(line) { var a = amounts(line); return a.length ? a[a.length - 1].v : null; }

  var RX = {
    total: /(総\s?合\s?計|税込\s?合\s?計|合\s?計|お会計(?!券|機)|御会計|納入額|納付額|請求金額|ご利用金額|お支払額|支払金額|お買上げ?\s?(計|金額)|お支払い?\s?(金額|額|合計)|ご請求額|領収金額|^計\b|grand\s?total|amount\s?due|balance\s?due|\btotal\b)/i,
    strongTotal: /(総\s?合\s?計|税込\s?合\s?計|お会計(?!券|機)|御会計|納入額|納付額|請求金額|ご請求額|領収金額|お支払い?\s?金額|grand\s?total|amount\s?due)/i,
    notTotal: /(小\s?計|^小(?=\s|¥|\d)|会計券|会計機|番号|#|subtotal|sub\s?total|対象|点数|預|釣|change|tender|ポイント|point|残高|割引額|値引額|内税額|外税額)/i,
    subtotal: /(小\s?計|^小(?=\s|¥|\d)|subtotal|sub\s?total)/i,
    tax: /(内?消費税等?|内税|外税|税額|\btax\b|\bvat\b|\bgst\b)/i,
    header: /(領収|レシート|receipt|tel|電話|〒|登録番号|担当|レジ|店舗|No\.|ID|#\d|伝票|取引|会員|いらっしゃいませ|ありがとう|毎度|welcome|thank|営業時間|www\.|http|\.com|\.jp|[都道府県市区町村]\S{0,15}\d+\s?-\s?\d+|丁目|番地|\d+F\b|インボイス|会計機|会計券|端末|お買い?上げ?誠|有難|ございます|おります|お待ち)/i,
    skipItem: /(合計|小計|総計|消費税|内税|外税|税額|税率|課税|預|釣|会計機|会計券|会員番号|番号|期限|お買い?上げ?誠|有難|ございます|おります|お待ち|お買上|ポイント|point|total|tax|change|cash|card|visa|master|jcb|amex|tender|balance|領収|レシート|登録番号|tel|電話|〒|担当|レジ|お支払|クレジット|現金|電子マネー|paypay|suica|pasmo|icoca|残高|対象|点数|お預|お釣|支払|ありがとう|またの|ご来店|交通系|QUICPay|iD決済|楽天|d払い|merpay|au\s?pay)/i,
    discount: /(値引|割引|クーポン|discount|coupon|off\b)/i,
    qtyLine: /^\s*[(（]?\s*(?:(\d{1,3})\s*(?:個|点|コ|ヶ)?\s*[x×X＊*]\s*(?:@|単価?|@単)?\s*¥?\s*([\d,]+)|@\s*¥?\s*([\d,]+)\s*[x×X＊*]\s*(\d{1,3})\s*(?:個|点|コ)?|(\d{1,3})\s*(?:個|点|コ)\s*(?:@|単)\s*¥?\s*([\d,]+))/,
    dateLike: /(20\d{2}\s?[年\/.\-]|令和|R\d{1,2}[.\/]|\d{1,2}月\d{1,2}日|\d{1,2}:\d{2})/
  };

  function findDate(text, today) {
    var t = toHalf(text), m, y, mo, d;
    if ((m = t.match(/令和\s?(\d{1,2}|元)\s?年\s?(\d{1,2})\s?月\s?(\d{1,2})\s?日/))) {
      y = 2018 + (m[1] === '元' ? 1 : +m[1]); mo = +m[2]; d = +m[3];
    } else if ((m = t.match(/(20\d{2})\s?[年\/.\-]\s?(\d{1,2})\s?[月\/.\-]\s?(\d{1,2})/))) {
      y = +m[1]; mo = +m[2]; d = +m[3];
    } else if ((m = t.match(/\bR\s?(\d{1,2})[.\/\-](\d{1,2})[.\/\-](\d{1,2})\b/))) {
      y = 2018 + +m[1]; mo = +m[2]; d = +m[3];
    } else if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})/))) {
      y = +m[3]; mo = +m[1]; d = +m[2];
      if (mo > 12) { var s = mo; mo = d; d = s; }
    } else if ((m = t.match(/\b(\d{2})[\/.](\d{1,2})[\/.](\d{1,2})\b/))) {
      y = 2000 + +m[1]; mo = +m[2]; d = +m[3];
    } else if ((m = t.match(/(\d{1,2})\s?月\s?(\d{1,2})\s?日/))) {
      y = +String(today || '').slice(0, 4) || new Date().getFullYear(); mo = +m[1]; d = +m[2];
    }
    if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
  }

  function findTime(text) {
    var m = toHalf(text).match(/(?:^|[^\d])([01]?\d|2[0-3])\s?[:時]\s?([0-5]\d)(?:\s?[:分]\s?\d{2})?\s?(am|pm|午前|午後)?/i);
    if (!m) return null;
    var h = +m[1], ap = (m[3] || '').toLowerCase();
    if ((ap === 'pm' || ap === '午後') && h < 12) h += 12;
    if ((ap === 'am' || ap === '午前') && h === 12) h = 0;
    return ('0' + h).slice(-2) + ':' + m[2];
  }

  function findPayment(text) {
    var t = toHalf(text);
    if (/paypay|楽天ペイ|d払い|au\s?pay|line\s?pay|メルペイ|merpay|qr|バーコード決済|コード決済/i.test(t)) return 'QR pay (PayPay etc.)';
    if (/suica|pasmo|icoca|manaca|kitaca|交通系|nanaco|waon|edy|quicpay|電子マネー/i.test(t) || /\biD\b/.test(t)) return 'IC card (Suica etc.)';
    if (/デビット|debit/i.test(t)) return 'Debit card';
    if (/クレジット|credit|visa|master|jcb|amex|american express|diners|カード/i.test(t)) return 'Credit card';
    if (/現金|お預り|お預かり|預り|お釣|釣り|釣銭|お頂|cash/i.test(t)) return 'Cash';
    return null;
  }

  function findCurrency(text, fallback) {
    if (/円|¥|￥/.test(text)) return 'JPY';
    if (/€|\bEUR\b/.test(text)) return 'EUR';
    if (/£|\bGBP\b/.test(text)) return 'GBP';
    if (/\$|\bUSD\b/.test(text)) return fallback && /USD|AUD|CAD|NZD|SGD|HKD|TWD/.test(fallback) ? fallback : 'USD';
    if (/(^|\s)\d+\.\d{2}(\s|$)/m.test(text) && /^(JPY|KRW|VND|IDR)$/.test(fallback || 'JPY')) return 'USD';
    return fallback || 'JPY';
  }

  /* The item name: the row up to its price, without product codes and tax marks. */
  function itemName(line, price) {
    var re = new RegExp(MONEY_SRC, 'g'), m, cut = -1;
    while (price !== null && price !== undefined && (m = re.exec(line))) { var v = toNumber((m[1] || '') + m[3]); if (v !== null && Math.abs(Math.abs(v) - Math.abs(price)) < 0.001) cut = m.index; }
    var n = cut >= 0 ? line.slice(0, cut) : line;
    n = n.replace(/^\s*[A-Za-z][A-Za-z ]{0,11}\s+(?=\d{3,5}(\s|[^\d\s,.%]))/, '').replace(/^\s*\d{6,}\s*/, '')
      .replace(/^\s*\d{3,5}(\s+(?=\S)|(?=[^\d\s,.%])(?!ml|mL|g\b|kg|円|個|枚|本|L\b|cm|mm))/, '')
      .replace(/(税抜|税拔|税込|税別|外税|内税)/g, ' ');
    return n.replace(/[¥$€£@*※★☆◎○●◆◇■□◈♦]+/g, ' ')
      .replace(/\d+(\.\d+)?\s*%/g, ' ').replace(/(^|\s)(軽|外|内|非|税|T|S)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /* ---------- shop names ---------- */
  function norm(s) {
    return toHalf(String(s || '')).normalize('NFKC').toUpperCase()
      .replace(/[\s・･\-ー_'’.,，、。:：()（）「」【】\[\]]/g, '').replace(/[ァ-ヶ]/g, function (c) { return c; });
  }
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    if (!m) return n; if (!n) return m;
    for (i = 0; i <= m; i++) d[i] = [i];
    for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  /* How well `needle` appears inside `hay` (1 = exactly), allowing a misread character or two. */
  function within(hay, needle) {
    if (!needle || !hay) return 0;
    if (hay.indexOf(needle) >= 0) return 1;
    if (needle.length < 3) return 0;
    var best = 0, L = needle.length;
    for (var w = Math.max(2, L - 1); w <= L + 1; w++)
      for (var i = 0; i + w <= hay.length; i++) {
        var s = 1 - lev(hay.substr(i, w), needle) / Math.max(L, w);
        if (s > best) best = s;
      }
    return best;
  }
  function matchShop(lines) {
    var best = null;
    lines.forEach(function (l, li) {
      var h = norm(l);
      if (!h) return;
      SHOPS.forEach(function (s) {
        for (var k = 2; k < s.length; k++) {
          var sc = within(h, norm(s[k]));
          var need = norm(s[k]).length <= 3 ? 1 : norm(s[k]).length <= 5 ? 0.8 : 0.75;
          if (sc >= need) {
            var score = sc + norm(s[k]).length / 100 - li / 1000;
            if (!best || score > best.score) best = { name: s[0], cat: s[1], score: score, line: li };
          }
        }
      });
    });
    return best;
  }

  /* ---------- rebuilding rows from boxes ---------- */
  function pct(a, q) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.max(0, Math.floor(q * (a.length - 1))))]; }
  /* Text from a screen or table behind the receipt sits outside the receipt's own column. */
  function dropBackground(boxes) {
    var hs = median(boxes.map(function (b) { return b.h; })) || 10;
    var money = boxes.filter(function (b) { return /[¥￥]\s?[\d,.]+|[\d,]+\s?円/.test(b.t); });
    var jp = boxes.filter(function (b) { return /[\u3040-\u30ff\u4e00-\u9fff]/.test(b.t); });
    if (money.length < 2 || jp.length < 4) return boxes;
    var right = pct(money.map(function (b) { return b.x1; }), 0.75) + 1.2 * hs;
    var left = pct(jp.map(function (b) { return b.x0; }), 0.1) - 2.5 * hs;
    if (right - left < 6 * hs) return boxes;
    return boxes.filter(function (b) { return b.x > left && b.x < right; });
  }
  function median(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
  function layout(results) {
    var boxes = (results || []).filter(function (r) { return r && r.text && String(r.text).trim() && !(typeof r.confidence === 'number' && r.confidence < 0.45); }).map(function (r) {
      var p = (r.box && r.box.points) || [];
      if (p.length < 4) { var b = r.box || {}; p = [{ x: b.x, y: b.y }, { x: b.x + b.width, y: b.y }, { x: b.x + b.width, y: b.y + b.height }, { x: b.x, y: b.y + b.height }]; }
      var w = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y), h = (Math.hypot(p[3].x - p[0].x, p[3].y - p[0].y) + Math.hypot(p[2].x - p[1].x, p[2].y - p[1].y)) / 2;
      return { t: String(r.text), p: p, w: w, h: h, a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x), c: r.confidence,
        cx: (p[0].x + p[1].x + p[2].x + p[3].x) / 4, cy: (p[0].y + p[1].y + p[2].y + p[3].y) / 4 };
    });
    if (!boxes.length) return [];
    var th = median(boxes.filter(function (b) { return b.w > 2 * b.h; }).map(function (b) { return b.a; })) || 0;
    var cs = Math.cos(-th), sn = Math.sin(-th);
    boxes.forEach(function (b) {
      b.y = sn * b.cx + cs * b.cy; b.x = cs * b.cx - sn * b.cy;
      b.x0 = b.x - b.w / 2; b.x1 = b.x + b.w / 2;
    });
    boxes = dropBackground(boxes);
    boxes.sort(function (a, b) { return a.y - b.y; });
    var lines = [];
    boxes.forEach(function (b) {
      var best = null, bd = Infinity;
      for (var i = Math.max(0, lines.length - 3); i < lines.length; i++) {
        var L = lines[i], d = Math.abs(L.y - b.y), lim = 0.55 * Math.min(L.h, b.h);
        var overlap = L.parts.some(function (q) { return b.x0 < q.x1 - 4 && b.x1 > q.x0 + 4; });
        if (d < lim && !overlap && d < bd) { best = L; bd = d; }
      }
      if (best) { best.parts.push(b); best.y = (best.y * (best.parts.length - 1) + b.y) / best.parts.length; best.h = Math.max(best.h, b.h); }
      else lines.push({ y: b.y, h: b.h, parts: [b] });
    });
    lines.forEach(function (L) {
      L.parts.sort(function (a, b) { return a.x - b.x; });
      L.text = L.parts.map(function (q) { return q.t; }).join(' ');
      L.x0 = L.parts[0].x0; L.x1 = L.parts[L.parts.length - 1].x1;
    });
    lines.sort(function (a, b) { return a.y - b.y; });
    return lines;
  }

  /* ---------- main ---------- */
  function parseReceipt(input, opts) {
    opts = opts || {};
    var rows;
    if (Array.isArray(input)) rows = layout(input).map(function (L) { var cs = L.parts.map(function (q) { return typeof q.c === 'number' ? q.c : 1; }); return { t: cleanLine(L.text), h: L.h, c: Math.min.apply(null, cs), parts: L.parts.map(function (q) { return cleanLine(q.t); }) }; });
    else rows = String(input || '').split(/\r?\n/).map(function (l) { return { t: cleanLine(l), h: 0, c: 1, parts: null }; });
    rows = rows.filter(function (r) { return r.t; });
    // A thousands digit the reader split onto its own row ("3," next to "883 円") goes back in front.
    for (var k0 = 0; k0 < rows.length; k0++) {
      var mm = rows[k0].t.match(/^(\d{1,3}),$/);
      if (!mm) continue;
      [k0 - 1, k0 + 1].some(function (j) {
        if (j < 0 || j >= rows.length) return false;
        var t2 = rows[j].t.replace(/(^|[^\d,.])(\d{3})(?=\s?円|\s*$)/, function (a, p1, p2) { return p1 + mm[1] + ',' + p2; });
        if (t2 === rows[j].t) return false;
        rows[j].t = t2; rows[k0].t = ''; return true;
      });
    }
    rows = rows.filter(function (r) { return r.t; });
    var lines = rows.map(function (r) { return r.t; });
    var flat = lines.join('\n');
    var r = { merchant: null, date: null, time: null, total: null, tax: null, payment: null,
      category: null, items: [], currency: null, found: [], shopKey: '', itemsMatch: false };

    r.currency = findCurrency(flat, opts.currency);
    r.date = findDate(flat, opts.today);
    var dl = lines.filter(function (l) { return findDate(l, opts.today); })[0];
    r.time = (dl && findTime(dl.replace(/^.*?(20\d{2}|令和|R\d)/, '$1'))) || findTime(flat);

    // Where the item list ends: the first subtotal/total line.
    var firstTotalIdx = -1, i;
    for (i = 0; i < lines.length; i++) if ((RX.total.test(lines[i]) && !RX.notTotal.test(lines[i])) || RX.subtotal.test(lines[i])) { firstTotalIdx = i; break; }
    // Payment is only looked for after the items, so an item called "Card case" can't set it.
    r.payment = findPayment(lines.slice(firstTotalIdx > 0 ? firstTotalIdx : 0).join('\n')) || findPayment(flat);

    // Header: lines before the first priced item.
    var firstItemIdx = -1, dateIdx = -1;
    for (i = 0; i < (firstTotalIdx > 0 ? firstTotalIdx : lines.length); i++) if (RX.dateLike.test(lines[i])) { dateIdx = i; break; }
    for (i = dateIdx + 1; i < (firstTotalIdx > 0 ? firstTotalIdx : lines.length); i++) {
      var a0 = amounts(lines[i]), sl = stripNonMoney(lines[i]).replace(/[\s軽外内非※*★]+$/, '');
      if (a0.length && a0[a0.length - 1].end >= sl.length - 1 && LETTER.test(stripNonMoney(lines[i]).replace(new RegExp(MONEY_SRC, 'g'), '')) && !RX.header.test(lines[i]) && !RX.dateLike.test(lines[i])) { firstItemIdx = i; break; }
    }
    var lim = firstItemIdx >= 0 ? firstItemIdx : (firstTotalIdx > 0 ? firstTotalIdx : Math.min(lines.length, 8)), lastHead = -1;
    for (i = 0; i < lim; i++) if (RX.header.test(lines[i]) || RX.dateLike.test(lines[i]) || /領収|レシート|receipt/i.test(lines[i])) lastHead = i;
    var headEnd = firstItemIdx >= 0 ? Math.min(firstItemIdx, lastHead + 1 || firstItemIdx) : (lastHead >= 0 ? lastHead + 1 : Math.min(lines.length, 6));
    if (headEnd < 1) headEnd = Math.min(1, lines.length);

    // Shop: a learned name first, then a known chain, then the most prominent header line.
    var shop = matchShop(lines.slice(0, Math.max(headEnd, 3)).concat(lines.slice(-4)));
    var hs = rows.slice(0, headEnd).map(function (x) { return x.h; }).filter(Boolean), mh = median(hs) || 1;
    var cand = null, tel = flat.match(/(?:TEL|電話|☎)\s*[:：.]?\s*(0\d{1,4})\s?-?\s?(\d{1,4})\s?-?\s?(\d{3,4})/i);
    r.phone = tel ? tel[1] + tel[2] + tel[3] : '';
    rows.slice(0, Math.max(headEnd, 1)).forEach(function (row, idx) {
      var l = row.t, letters = (l.match(LETTERS) || []).length, digits = (l.match(/\d/g) || []).length;
      if (row.c < 0.75) return;
      if (letters < 2 || digits > letters || l.length > 30 || RX.dateLike.test(l) || RX.header.test(l) || /(電話|TEL|〒|登録番号|領収|レシート|receipt|いらっしゃい|ありがとう|毎度|様$|御中|^\W*$)/i.test(l) || /[都道府県市区町村]\S*\d/.test(l)) return;
      var score = (row.h ? row.h / mh : 1) * 2 - idx * 0.15 - (/店$|支店|営業所/.test(l) ? 0.6 : 0) - (/[都道府県市区町村]\S*\d/.test(l) ? 1 : 0);
      if (!cand || score > cand.score) cand = { t: l, score: score };
    });
    var reg = flat.replace(/\s/g, '').match(/T(\d{13})/);
    r.shopKeys = [reg ? 'REG' + reg[1] : '', r.phone ? 'TEL' + r.phone : '', norm(cand ? cand.t : (shop ? shop.name : ''))].filter(Boolean);
    r.shopKey = r.shopKeys[0] || '';
    var payee = flat.match(/加入者名\s*([^\s\d]{2,20})/);
    var learned = opts.learn && opts.learn.shops ? opts.learn.shops : {};
    var nameKey = norm(cand ? cand.t : '');
    var lk = r.shopKeys.filter(function (k) { return learned[k]; })[0] || (nameKey.length > 3 ? Object.keys(learned).filter(function (k) { return !/^(REG|TEL)\d/.test(k) && k.length > 3 && within(nameKey, k) >= 0.8; })[0] : null);
    if (lk) r.merchant = learned[lk];
    else if (shop) r.merchant = shop.name;
    else if (payee) r.merchant = payee[1];
    else if (cand) r.merchant = cand.t.replace(/^[^A-Za-z0-9぀-鿿]+|[^A-Za-z0-9぀-鿿)）]+$/g, '');

    // Total: keyword lines (amount on the line or the next one).
    var cands = [];
    lines.forEach(function (l, idx) {
      if (!RX.total.test(l) || RX.notTotal.test(l)) return;
      var a = lastAmount(l);
      if (a === null && lines[idx + 1] && !RX.notTotal.test(lines[idx + 1]) && !LETTER.test(stripNonMoney(lines[idx + 1]).replace(new RegExp(MONEY_SRC, 'g'), ''))) a = lastAmount(lines[idx + 1]);
      if (a !== null && a > 0) cands.push({ v: a, strong: RX.strongTotal.test(l) });
    });

    // Tax: the amount after the last tax word on each line (skipping "taxable amount" figures);
    // receipts often repeat the same tax figure, so each distinct amount counts once.
    var taxVals = [], outVals = [];
    lines.forEach(function (l) {
      var re = new RegExp(RX.tax.source, 'gi'), m, last = null;
      while ((m = re.exec(l))) last = m;
      if (!last) return;
      var rest = l.slice(last.index + last[0].length);
      if (/対象|合計/.test(rest)) return;
      var a = amounts(rest), v = a.length ? a[0].v : null;
      if (v === null || v <= 0) return;
      if (taxVals.indexOf(v) < 0) taxVals.push(v);
      if (/外税|\btax\b|\bvat\b|\bgst\b/i.test(l) && !/内/.test(l) && outVals.indexOf(v) < 0) outVals.push(v);
    });
    var outsideTax = outVals.reduce(function (s2, v) { return s2 + v; }, 0);
    var tax = outVals.length ? outsideTax : taxVals.reduce(function (s2, v) { return s2 + v; }, 0), taxSeen = taxVals.length > 0;

    // Items: the rows between the header and the first total line.
    var end = firstTotalIdx > 0 ? firstTotalIdx : lines.length, items = [], pendingName = null;
    var start = headEnd;
    // A name-only row just above the first priced row belongs to it (price printed lower).
    if (start > 0 && start < lines.length && !amounts(lines[start - 1]).length && LETTER.test(lines[start - 1]) && !RX.header.test(lines[start - 1]) && !RX.dateLike.test(lines[start - 1]) && !/領収|レシート/.test(lines[start - 1])) start--;
    // When most prices in the list carry ¥ or 円, a bare number (register or slip number) is not a price.
    var withSym = 0, priced = 0;
    for (i = start; i < end; i++) { var la = amounts(lines[i]); if (la.length && LETTER.test(lines[i])) { priced++; if (la[la.length - 1].sym) withSym++; } }
    var needSym = priced >= 2 && withSym / priced >= 0.6, pendingCode = false;
    var codeRe = /^\s*(?:[A-Za-z][A-Za-z ]{0,11}\s+)?\d{3,5}\s?(?=[^\d\s,.%])/;
    for (i = start; i < end; i++) {
      var line = lines[i];
      if (/^\s*[A-Za-z]{0,3}\s?\d{3,6}\s?[A-Za-z]?\s*$/.test(line)) continue; // a product code on its own row
      var qm = line.match(RX.qtyLine);
      if (qm) {
        var q = +(qm[1] || qm[4] || qm[5]), unit = toNumber(qm[2] || qm[3] || qm[6]);
        var after = amounts(line.slice(qm[0].length)), lineTotal = after.length ? after[after.length - 1].v : (q && unit ? q * unit : null);
        var tgt = items[items.length - 1];
        if (pendingName) { items.push({ name: pendingName, qty: q || 1, price: lineTotal || 0 }); pendingName = null; }
        else if (tgt) { tgt.qty = q || tgt.qty; if (lineTotal) tgt.price = lineTotal; }
        continue;
      }
      if (RX.skipItem.test(line) && !RX.discount.test(line)) { pendingName = null; continue; }
      var am = amounts(line), lastA = am.length ? am[am.length - 1] : null, price = lastA ? lastA.v : null;
      if (lastA && needSym && !lastA.sym && !/^-/.test(String(price))) price = null;
      var name = itemName(line, price), startsCode = codeRe.test(line);
      var hasName = (name.match(LETTERS) || []).length >= 1 && !/^(軽|外|内|税|非)$/.test(name);
      if (price === null || price === 0) {
        if (hasName && !/^[<＜【\[(（].*[>＞】\])）]$/.test(name)) { pendingName = name; pendingCode = startsCode; }
        continue;
      }
      if (!hasName) {
        if (pendingName) { name = pendingName; pendingName = null; }
        else continue;
      } else if (pendingName && ((name.length <= 2 && !/\d/.test(pendingName)) || (pendingCode && !startsCode))) { name = pendingName + ' ' + name; pendingName = null; }
      else pendingName = null;
      // A price row whose name is only a size ("8枚") with the real name on the next row (curled paper).
      if (/^(\d+\s?(枚|個|本|g|kg|ml|mL|L|入|P|パック|切)|.{1,2})$/.test(name) && i + 1 < end && !amounts(lines[i + 1].replace(codeRe, '')).length && LETTER.test(lines[i + 1]) && !RX.skipItem.test(lines[i + 1])) {
        name = itemName(lines[i + 1], null) + ' ' + name; i++;
      }
      var mq = name.match(/(?:\s?[×＊*]|\s[xX])\s*(\d{1,3})\s*$/);
      if (mq) name = name.slice(0, mq.index).trim();
      if (RX.discount.test(line) && price > 0) price = -price;
      items.push({ name: name.slice(0, 60), qty: mq ? +mq[1] || 1 : 1, price: price });
    }
    // Learned item spellings.
    var li = opts.learn && opts.learn.items ? opts.learn.items : {};
    items.forEach(function (it) { var k = norm(it.name); if (li[k]) it.name = li[k]; });

    var cmax = cands.length ? Math.max.apply(null, cands.map(function (c) { return c.v; })) : null;
    if (cmax) items = items.filter(function (it) { return Math.abs(it.price) <= cmax * 1.01; });
    var sum = Math.round(items.reduce(function (s, it) { return s + it.price; }, 0) * 100) / 100;
    var close = function (a, b) { return Math.abs(a - b) < 0.011; };
    if (cands.length) {
      var strong = cands.filter(function (c) { return c.strong; });
      var match = cands.filter(function (c) { return close(c.v, sum) || close(c.v, sum + outsideTax) || close(c.v, sum + tax); })[0];
      r.total = match ? match.v : (strong.length ? Math.max.apply(null, strong.map(function (c) { return c.v; })) : Math.max.apply(null, cands.map(function (c) { return c.v; })));
    } else {
      var all = [];
      lines.forEach(function (l) { if (!RX.notTotal.test(l)) amounts(l).forEach(function (a) { if (a.v > 0) all.push(a.v); }); });
      var m2 = all.filter(function (v) { return items.length && (close(v, sum) || close(v, sum + outsideTax)); })[0];
      r.total = m2 || (all.length ? Math.max.apply(null, all) : null);
    }
    if (r.total) items = items.filter(function (it) { return Math.abs(it.price) <= r.total * 1.01; });
    r.items = items;
    if (taxSeen && (!r.total || tax < r.total * 0.25)) r.tax = Math.round(tax * 100) / 100;
    r.itemsMatch = !!(r.total && items.length && (close(sum, r.total) || close(sum + outsideTax, r.total) || close(sum + tax, r.total)));

    // Category: what you chose for this shop before, then the chain, then words on the receipt.
    var hist = opts.history || {};
    if (r.merchant && hist[norm(r.merchant)]) r.category = hist[norm(r.merchant)];
    else if (shop) r.category = shop.cat;
    else for (i = 0; i < CAT_WORDS.length; i++) if (CAT_WORDS[i][1].test(flat)) { r.category = CAT_WORDS[i][0]; break; }
    if (!r.category && items.filter(function (it) { return FOOD.test(it.name); }).length >= Math.min(2, items.length)) r.category = 'Groceries';

    ['merchant', 'date', 'time', 'total', 'tax', 'payment', 'category'].forEach(function (k) { if (r[k] !== null && r[k] !== undefined) r.found.push(k); });
    if (r.items.length) r.found.push('items');
    r.text = lines.join('\n');
    return r;
  }

  var api = { parseReceipt: parseReceipt, layout: layout, norm: norm, CATS: CATS, _amounts: amounts, _findDate: findDate, _clean: cleanLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ReceiptParser = api;
})(this);
