export type MediaoceanInventoryRecord = {
  externalPlacementId: string;
  placementCode: string;
  placementName: string;
  propertyCode: string;
  propertyName: string;
  domain: string;
  format: string;
  type: "VIDEO" | "DISPLAY" | "APP";
  width?: number;
  height?: number;
};

export interface MediaoceanAdapterClient {
  authenticate(): Promise<{ accessToken: string; expiresAt: string }>;
  fetchInventory(sourceExternalId: string): Promise<MediaoceanInventoryRecord[]>;
}

export class MockMediaoceanClient implements MediaoceanAdapterClient {
  async authenticate() {
    return {
      accessToken: "mock-mediaocean-token",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
    };
  }

  async fetchInventory(_sourceExternalId: string): Promise<MediaoceanInventoryRecord[]> {
    return [
      {
        externalPlacementId: "mo-placement-201",
        placementCode: "mid-roll-article",
        placementName: "Mid-roll Article",
        propertyCode: "publisher-web",
        propertyName: "Publisher Web",
        domain: "publisher.example",
        format: "instream",
        type: "VIDEO",
        width: 1280,
        height: 720
      }
    ];
  }
}
