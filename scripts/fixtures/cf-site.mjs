import { loadSite } from "../cf-native-preview.mjs";

// Synthetic configuration for provider responses and local CLI subprocesses.
export const fixtureEnv = {
	OPF_GALLERY_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
	OPF_GALLERY_WORKERS_SUBDOMAIN: "example-team",
};
export const fixtureSite = () => ({
	...loadSite(fixtureEnv),
	workerId: "1".repeat(32),
	bootstrap: { pr: 17, head: "a".repeat(40) },
});
