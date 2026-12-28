import { Client } from 'appwrite';
import { appwriteEndpoint, appwriteProject } from './appwrite-config.ts';

export const client = new Client().setEndpoint(appwriteEndpoint).setProject(appwriteProject);
