import XMLHttpRequest from "xhr2";

/**
 * The official PlayCanvas `Http` implementation uses XMLHttpRequest to fetch
 * `config.json` and asset metadata. Node has no native XMLHttpRequest.
 */
export function createXmlHttpRequestConstructor(): typeof XMLHttpRequest {
  return XMLHttpRequest;
}
