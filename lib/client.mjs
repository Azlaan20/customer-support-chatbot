export async function consume(response, update) {
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.startsWith("application/x-ndjson")
  )
    throw Error();
  let buffer = "",
    text = "",
    done = false;
  for await (const part of response.body.pipeThrough(
    new TextDecoderStream("utf8", { fatal: true }),
  )) {
    buffer += part;
    if (buffer.length > 8192) throw Error();
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const frame = JSON.parse(line);
      if (done || !frame || Object.keys(frame).length !== 1) throw Error();
      if (frame.done === true) done = true;
      else if (
        typeof frame.text === "string" &&
        frame.text &&
        text.length + frame.text.length <= 700
      ) {
        text += frame.text;
        update(text);
      } else throw Error();
    }
  }
  if (!done || buffer || !text) throw Error();
  return text;
}
export function failure(status) {
  return status === 429
    ? "Request limit reached. Wait a minute before retrying."
    : status === 408
      ? "Response timed out."
      : status === 400
        ? "Check your question for invalid characters."
        : "Response interrupted. Please try again.";
}
export function rate(store, turns, id, value) {
  if (!turns.some((t) => t.id === id && t.complete) || ![1, -1].includes(value))
    throw Error();
  const next = turns.map((t) => (t.id === id ? { ...t, vote: value } : t));
  store.setItem(
    "support-votes",
    JSON.stringify(
      next
        .filter((t) => t.vote)
        .slice(-20)
        .map((t) => [t.id, t.vote]),
    ),
  );
  return next;
}
