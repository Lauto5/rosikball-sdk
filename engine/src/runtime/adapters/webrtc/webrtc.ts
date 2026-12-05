import wrtc from "@roamhq/wrtc";

export interface RtcGlobals {
  RTCPeerConnection: unknown;
  RTCSessionDescription: unknown;
  RTCIceCandidate: unknown;
  MediaStream?: unknown;
  MediaStreamTrack?: unknown;
  RTCDataChannel?: unknown;
}

/**
 * The official host creates real peer connections and data channels. We use a
 * native Node WebRTC implementation instead of simulating WebRTC.
 */
export function createRtcGlobals(): RtcGlobals {
  const source = wrtc as Record<string, unknown>;
  return {
    RTCPeerConnection: source.RTCPeerConnection,
    RTCSessionDescription: source.RTCSessionDescription,
    RTCIceCandidate: source.RTCIceCandidate,
    ...(source.MediaStream ? { MediaStream: source.MediaStream } : {}),
    ...(source.MediaStreamTrack ? { MediaStreamTrack: source.MediaStreamTrack } : {}),
    ...(source.RTCDataChannel ? { RTCDataChannel: source.RTCDataChannel } : {}),
  };
}
