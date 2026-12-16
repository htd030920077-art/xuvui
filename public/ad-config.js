// No ads or advertising requests are made until a real sponsorship is configured.
// This is for directly contracted image banners, not a network SDK or rewarded ads.
export const advertisingConfig = {
  enabled: false,
  provider: 'none', // 'direct' only after agreeing to a sponsorship.
  placements: {
    home: null,
    farm: null
  }
};
// Example of a directly contracted placement (image must be hosted on this site):
// home: { imageUrl: './public/sponsor-banner.webp', destinationUrl: 'https://advertiser.example/', advertiser: 'Tên nhà tài trợ', alt: 'Mô tả quảng cáo' }
// Do not store passwords, API secrets, or payment credentials in this public file.
