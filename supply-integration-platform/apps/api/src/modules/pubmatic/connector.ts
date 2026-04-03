import { Placement, PubmaticMapping, SspConnection } from "@prisma/client";

export type PubmaticPayload = {
  publisherId: string;
  siteId: string;
  adUnitId?: string | null;
  adUnitCode: string;
  adUnitName: string;
  mediaType: string;
  size: { width: number | null; height: number | null };
  floorCpm?: number | null;
  currency: string;
};

export interface PubmaticConnector {
  pushMapping(payload: PubmaticPayload, connection: SspConnection): Promise<{ externalId: string; status: "accepted" | "rejected" }>;
}

export class MockPubmaticConnector implements PubmaticConnector {
  async pushMapping(payload: PubmaticPayload, _connection: SspConnection) {
    return {
      externalId: payload.adUnitId ?? `pm-${payload.adUnitCode}`,
      status: "accepted" as const
    };
  }
}

export function buildPubmaticPayload(placement: Placement, mapping: PubmaticMapping) {
  const payload: PubmaticPayload = {
    publisherId: mapping.pubmaticPublisherId ?? "TODO-publisher-id",
    siteId: mapping.pubmaticSiteId ?? "TODO-site-id",
    adUnitId: mapping.pubmaticAdUnitId,
    adUnitCode: placement.code,
    adUnitName: mapping.pubmaticAdUnitName ?? placement.name,
    mediaType: placement.type,
    size: {
      width: placement.width,
      height: placement.height
    },
    floorCpm: placement.floorCpm ? Number(placement.floorCpm) : null,
    currency: placement.currency
  };

  const errors = [] as string[];
  if (!mapping.pubmaticPublisherId) errors.push("pubmaticPublisherId is required");
  if (!mapping.pubmaticSiteId) errors.push("pubmaticSiteId is required");
  if (!placement.code) errors.push("placement code is required");
  if (!placement.format) errors.push("placement format is required");

  return { payload, errors };
}
