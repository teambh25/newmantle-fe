/**
 * 뉴맨틀 피드백 웹앱 (docs/specs/feedback-migration)
 * 브라우저가 보낸 피드백 한 건을 시트에 한 행으로 적고, 디스코드로 알린다.
 *
 * 처음 만들 때 (편집기에서)
 * 1. 새 스프레드시트 파일을 만들고 탭 이름을 SHEET_NAME으로 바꾼다. 1행에 HEADERS 값을 적는다 (순서·추가 컬럼은 자유)
 *    처리 완료는 DONE_HEADER 이름의 컬럼을 두면 새 행마다 빈 체크박스가 들어간다. 체크박스를 아래로 미리 깔아 두지 않는다 (새 행이 그 아래에 붙는다)
 * 2. 파일 → 설정 → 일반 → 시간대를 "(GMT+09:00) 서울"로 둔다 (received_at 표시용)
 * 3. 확장 프로그램 → Apps Script를 열고, 프로젝트 설정의 스크립트 ID를 이 폴더 .clasp.json에 적는다
 * 4. 프로젝트 설정 → 스크립트 속성에 DISCORD_WEBHOOK_URL을 넣는다 (저장소에 두지 않는다, Dec-6)
 *    프로젝트 설정 → Google Cloud Platform 프로젝트에 표준 GCP 프로젝트 번호를 넣는다 (로그를 보려면 필요, Dec-24)
 *    로그인용 GCP 프로젝트와 다른 피드백 전용 프로젝트를 쓴다. 그 프로젝트의 OAuth 동의 화면을 외부로 만들고 "앱 게시"로 프로덕션에 둔다
 *    (테스트 상태면 승인이 7일 뒤 만료돼 웹앱이 멈춘다, Dec-25)
 *    GCP 프로젝트를 바꾸면 기존 승인이 풀린다. 편집기에서 authorize를 실행해 다시 승인받는다 ("확인하지 않은 앱" → 고급 → 이동)
 * 5. 아래 "코드 올리기"를 한 뒤, 배포 → 새 배포 → 웹앱. 실행 계정: 나, 액세스: 모든 사용자
 *
 * 코드 올리기 (이 폴더의 파일이 원본이다. 편집기에서 고치지 않는다, Dec-23)
 * - 처음 한 번: npx @google/clasp login (시트를 소유한 계정, 동의 화면의 권한을 모두 체크)
 * - 이 폴더에서: npx @google/clasp push → 편집기 코드를 이 폴더 내용으로 덮어쓴다
 * - 이어서: npx @google/clasp create-deployment -i <배포 ID> -d "<바꾼 내용>"
 *   배포 ID는 .env NEXT_PUBLIC_FEEDBACK_URL의 /macros/s/ 뒤 값이다. -i 없이 배포하면 새 배포가 생겨 URL이 바뀐다
 * - 배포나 GCP 변경 뒤에는 정상 피드백 하나를 보내 시트 행과 디스코드 알림을 확인한다. 형식이 틀린 요청은 권한이 없어도 거절 응답이 와서 장애를 가린다 (Dec-25)
 *
 * 요청: POST, Content-Type text/plain, 본문은 JSON 문자열 (Dec-2)
 *   { feedback, quiz_date, game_status, user_type, subject_id }
 * 응답: { "ok": true } 또는 { "ok": false }. 프론트는 ok가 아니면 Sentry로 보고한다 (Dec-4)
 *
 * 시트에 없는 피드백 되찾기 (Dec-22)
 * Sentry나 디스코드로 실패 알림이 오면, 연결된 GCP 프로젝트의 로그 탐색기에서 그 시각의 "받은 요청" 로그를 찾아 원문을 시트에 옮겨 적는다.
 * 편집기의 실행 기록에는 익명 요청의 로그가 보이지 않는다 (Dec-24). 로그 보관 기간(기본 30일)이 지나기 전에 옮긴다
 */

const SHEET_NAME = "feedback";
const MAX_LENGTH = 500;
const DISCORD_MAX_LENGTH = 2000;
/** 공개 주소라 아주 큰 요청이 올 수 있다. 정상 요청(본문 500자 + 필드)은 잘리지 않는 길이 (Dec-22) */
const LOG_MAX_LENGTH = 2000;

/** 시트 1행의 헤더 이름. 값은 헤더 이름을 찾아 넣으므로 컬럼 순서를 바꾸거나 사람이 채우는 컬럼을 더해도 된다 (Dec-12) */
const HEADERS = {
  receivedAt: "received_at",
  userType: "user_type",
  subjectId: "subject_id",
  quizDate: "quiz_date",
  gameStatus: "game_status",
  feedback: "feedback",
};

/** 사람이 처리 완료를 표시하는 컬럼. 있으면 새 행마다 빈 체크박스를 넣는다 (Dec-12) */
const DONE_HEADER = "done";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GAME_STATUSES = ["playing", "solved", "given_up"];
const USER_TYPES = ["user", "guest"];
/** 디스코드 알림 머리줄에 쓰는 게임 상태 이름 (Dec-6) */
const GAME_STATUS_LABELS = { playing: "진행 중", solved: "정답", given_up: "포기" };

function doPost(e) {
  logRequest(e);
  const input = parseInput(e);
  // 형식이 틀린 요청은 디스코드에 알리지 않는다. 누구나 보낼 수 있는 주소라 알림이 스팸 통로가 된다 (Dec-5)
  if (!input) return respond(false);

  try {
    appendFeedback(input);
  } catch (error) {
    notifyDiscord("피드백 저장 실패: " + error.message);
    return respond(false);
  }
  // 알림이 실패해도 저장은 성공으로 본다 (Dec-6)
  notifyDiscord(formatNotification(input));
  return respond(true);
}

/**
 * 저장에 실패하거나 형식에서 거절돼도 본문을 되찾을 수 있게, 검증 전에 원문을 로그에 남긴다.
 * 로그는 GCP 프로젝트 권한이 있는 사람만 본다. 실행이 강제로 끝나도 남도록 맨 앞에서 남긴다 (Dec-22)
 */
function logRequest(e) {
  const contents = e && e.postData ? String(e.postData.contents) : null;
  if (contents === null) {
    console.log("받은 요청: 본문 없음");
    return;
  }
  const truncated = contents.length > LOG_MAX_LENGTH;
  console.log("받은 요청" + (truncated ? " (앞 " + LOG_MAX_LENGTH + "자)" : "") + ": " + contents.slice(0, LOG_MAX_LENGTH));
}

/** 형식이 맞으면 값을 돌려주고, 아니면 null. 값 자체가 참인지는 검증하지 않는다 (Dec-11) */
function parseInput(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return reject("JSON이 아님");
  }
  if (!data || typeof data !== "object") return reject("객체가 아님");

  const feedback = typeof data.feedback === "string" ? data.feedback.trim() : "";
  if (feedback.length === 0 || feedback.length > MAX_LENGTH) return reject("feedback 길이 " + feedback.length);
  if (!DATE_PATTERN.test(String(data.quiz_date))) return reject("quiz_date 형식");
  if (GAME_STATUSES.indexOf(data.game_status) === -1) return reject("game_status 값");
  if (USER_TYPES.indexOf(data.user_type) === -1) return reject("user_type 값");
  if (!UUID_PATTERN.test(String(data.subject_id))) return reject("subject_id 형식");

  return {
    feedback: feedback,
    quizDate: data.quiz_date,
    gameStatus: data.game_status,
    userType: data.user_type,
    subjectId: data.subject_id,
  };
}

/** 거절 이유는 로그(GCP 로그 탐색기)에만 남긴다. 원문은 logRequest가 이미 남겼다 */
function reject(reason) {
  console.warn("요청 거절: " + reason);
  return null;
}

function appendFeedback(input) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error("'" + SHEET_NAME + "' 탭이 없음");

  if (sheet.getLastColumn() === 0) throw new Error("1행에 헤더가 없음");
  // 헤더 앞뒤 공백은 무시한다
  const headerRow = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .map(function (header) {
      return String(header).trim();
    });
  const values = {
    receivedAt: new Date(),
    quizDate: input.quizDate,
    userType: input.userType,
    subjectId: input.subjectId,
    gameStatus: input.gameStatus,
    // 본문이 =, +, -, @로 시작하면 시트가 수식으로 읽는다. 글자 그대로 적히게 막는다 (Dec-17)
    feedback: asPlainText(input.feedback),
  };

  const row = headerRow.map(function () {
    return "";
  });
  const missing = Object.keys(HEADERS).filter(function (key) {
    return headerRow.indexOf(HEADERS[key]) === -1;
  });
  if (missing.length > 0) {
    throw new Error(
      "헤더가 없음: " +
        missing
          .map(function (key) {
            return HEADERS[key];
          })
          .join(", ")
    );
  }
  Object.keys(HEADERS).forEach(function (key) {
    row[headerRow.indexOf(HEADERS[key])] = values[key];
  });
  sheet.appendRow(row);

  // 체크박스를 아래로 미리 깔면 appendRow가 그 아래에 붙으므로, 새 행에만 넣는다
  const doneColumn = headerRow.indexOf(DONE_HEADER);
  if (doneColumn !== -1) sheet.getRange(sheet.getLastRow(), doneColumn + 1).insertCheckboxes();
}

function asPlainText(text) {
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function formatNotification(input) {
  // allowed_mentions에 더해, @ 뒤에 폭 없는 공백을 넣어 멘션 문법 자체를 깨뜨린다 (Dec-6)
  const message =
    "**" + input.quizDate + " 퀴즈 · " + GAME_STATUS_LABELS[input.gameStatus] + "**\n" +
    input.feedback.replace(/@/g, "@\u200b");
  return message.length > DISCORD_MAX_LENGTH ? message.slice(0, DISCORD_MAX_LENGTH - 1) + "…" : message;
}

/** 실패해도 던지지 않는다. 원인은 GCP 로그 탐색기에서 본다 */
function notifyDiscord(content) {
  const url = PropertiesService.getScriptProperties().getProperty("DISCORD_WEBHOOK_URL");
  if (!url) {
    console.warn("DISCORD_WEBHOOK_URL 스크립트 속성이 없음");
    return;
  }
  try {
    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      // 본문 속 @everyone 등이 멘션되지 않게 한다 (Dec-6)
      payload: JSON.stringify({ content: content, allowed_mentions: { parse: [] } }),
      muteHttpExceptions: true,
    });
    if (response.getResponseCode() >= 300) {
      console.error("디스코드 알림 실패: " + response.getResponseCode());
    }
  } catch (error) {
    console.error("디스코드 알림 실패: " + error.message);
  }
}

/**
 * 편집기에서 한 번 실행해 웹앱 권한(시트, 외부 요청)을 승인받는다. GCP 프로젝트를 바꾸면 승인이 풀린다 (Dec-25).
 * 시트 이름만 읽고, 디스코드 요청은 만들기만 하고 보내지 않는다
 */
function authorize() {
  console.log("시트: " + SpreadsheetApp.getActiveSpreadsheet().getName());
  UrlFetchApp.getRequest("https://discord.com/api/webhooks");
  console.log("권한 승인 완료");
}

function respond(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(
    ContentService.MimeType.JSON
  );
}
