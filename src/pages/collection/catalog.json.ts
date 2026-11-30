import { organizationCatalog } from "@/lib/collection";
export const prerender = true;
export const GET = () => Response.json(organizationCatalog);
