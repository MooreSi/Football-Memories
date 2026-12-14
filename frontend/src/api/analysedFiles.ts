/** One file of a published match's part (app spec 1280), with the reason in words when it cannot be
 *  read: the analysed match page and the Veo page's 2D match read the same files. */
export async function getAnalysed<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(response.status === 409 ? "This part of the match is stored on the MacBook, which is not connected." : "This part of the match could not be loaded.");
  return response.json() as Promise<T>;
}
