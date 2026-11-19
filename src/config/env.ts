import {z} from 'zod'

const envSchema = z.object({
	VITE_API_BASE_URL: z.url(),
	VITE_LOGTO_ENDPOINT: z.url(),
	VITE_LOGTO_APP_ID: z.string().min(1),
	VITE_LOGTO_API_RESOURCE: z.url(),
})

export type Env = z.infer<typeof envSchema>

export function parseEnv(raw: Record<string, unknown>): Env {
	const result = envSchema.safeParse(raw)
	if (!result.success) {
		const fields = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
		throw new Error(`Invalid environment variables:\n${fields.join('\n')}`)
	}
	return result.data
}

export const env = parseEnv(import.meta.env)
