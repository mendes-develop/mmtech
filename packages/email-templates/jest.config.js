/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
	preset: "ts-jest/presets/default-esm",
	testEnvironment: "node",
	extensionsToTreatAsEsm: [".ts", ".tsx"],
	roots: ["src"],
	testMatch: ["**/*.test.ts", "**/*.test.tsx"],
	transform: {
		"^.+\\.tsx?$": [
			"ts-jest",
			{
				useESM: true,
				tsconfig: {
					module: "ESNext",
					moduleResolution: "bundler",
					jsx: "react-jsx",
					strict: true,
					esModuleInterop: true,
					skipLibCheck: true,
				},
			},
		],
	},
};
