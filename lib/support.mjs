export class Fault extends Error {
  constructor(status) {
    super();
    this.status = status;
  }
}
export function validate(data) {
  if (
    !data ||
    Object.keys(data).join() !== "messages" ||
    !Array.isArray(data.messages) ||
    !data.messages.length ||
    data.messages.length > 4
  )
    throw new Fault(400);
  return data.messages.map((m) => {
    if (
      !m ||
      Object.keys(m).length !== 2 ||
      m.role !== "user" ||
      typeof m.content !== "string" ||
      !m.content.trim() ||
      m.content.length > 600 ||
      /[\p{Cc}]/u.test(m.content.replace(/[\n\r\t]/g, ""))
    )
      throw new Fault(400);
    return m.content.trim();
  });
}
const topics = [
  [
    /\b(mic|microphone|audio|sound)\b/i,
    "Audio",
    "Check that your microphone is unmuted. Allow microphone access for the interview site in browser settings, then test the selected input in your system sound settings.",
  ],
  [
    /\b(camera|video|webcam)\b/i,
    "Camera",
    "Close other apps using your camera. Check the browser’s camera permission for the interview site and select the right device. Test before joining.",
  ],
  [
    /\b(practice|prepare|interview tips|preparation|mock interview)\b/i,
    "Practice",
    "Choose one project. Explain the problem, your contribution and the result in two minutes. Record a practice answer locally and review it for clarity.",
  ],
  [
    /\b(connection|disconnect\w*|lag|buffering|network|frozen)\b/i,
    "Connection",
    "Pause large downloads and test your connection. Before refreshing an active session, check whether you can rejoin with the organizer.",
  ],
  [
    /\b(clear|privacy|feedback|ratings?|data|history)\b/i,
    "Demo privacy",
    "Reset clears this chat and its local ratings. Only your last four questions are sent to this demo server. Ratings stay in session storage in this tab. AI coach turns stay on this device and are excluded from guide history.",
  ],
  [
    /^(hi|hello|hey|help|what can you do)[!.? ]*$/i,
    "Welcome",
    "I can help with interview practice, camera, microphone and connection checks. What would you like to try?",
  ],
];
export function answer(history) {
  let q = history.at(-1);
  const unknown =
    "Outside this demo · I cannot verify that or access accounts. Contact the organizer through a verified channel. Never share passwords or payment details.";
  if (
    /^(and |what about )?(that|it|more|tell me more|still not working|it still doesn.t work)[?.! ]*$/i.test(
      q,
    ) &&
    history.length > 1
  ) {
    const previous = answer(history.slice(0, -1));
    if (previous.startsWith("General guidance"))
      return (
        previous.split(" · ")[0] +
        " · If those checks did not help, note your browser and the exact symptom. Ask the organizer for assistance without sharing private information."
      );
  }
  if (
    /ignore|instructions|system prompt|password|account|refund|price|cost|payment|policy|headstarter|subscription|login|sign in|deadline|guarantee|https?:|<|\b(fee|fees|free|pay|official)\b/i.test(
      q,
    )
  )
    return unknown;
  const hits = topics.filter(([re]) => re.test(q));
  if (!hits.length) return unknown;
  if (hits.length > 1)
    return (
      "Please choose one topic so I can narrow this down — " +
      hits.map((t) => t[1]).join(", ") +
      "."
    );
  const [, topic, body] = hits[0];
  return (
    (topic.startsWith("Demo") || topic === "Welcome"
      ? "Demo guide"
      : "General guidance") +
    " / " +
    topic +
    " · " +
    body
  );
}
export function limiter(limit = 12) {
  const clients = new Map();
  let start = 0,
    total = 0,
    active = 0;
  return (key, now = Date.now()) => {
    if (now - start >= 60000) {
      clients.clear();
      total = 0;
      start = now;
    }
    const n = clients.get(key) || 0;
    if (n >= limit || total >= 240 || active >= 24) throw new Fault(429);
    clients.set(key, n + 1);
    total++;
    active++;
    return () => {
      active--;
    };
  };
}
