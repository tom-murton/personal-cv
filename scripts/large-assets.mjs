// Shared by the build, the deploy sync and the Worker config check. Workers Static Assets accepts
// files up to 25 MiB; anything larger is served from this R2 bucket at the same URL.
export const largeAssetLimit = 25 * 1024 * 1024;
export const largeAssetBucket = "tom-murton-site-large-files";
