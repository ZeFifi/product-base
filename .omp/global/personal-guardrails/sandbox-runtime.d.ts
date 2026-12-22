// The part of @anthropic-ai/sandbox-runtime 0.0.84 that sandbox.ts uses. The package is installed next
// to the personal extension, not in this repo, whose type-check cannot read its own types.
declare module '@anthropic-ai/sandbox-runtime' {
  interface SandboxPolicy {
    network: { allowedDomains: string[]; deniedDomains: string[]; allowLocalPorts: number[] };
    filesystem: {
      denyRead: string[];
      allowRead: string[];
      allowWrite: string[];
      denyWrite: string[];
    };
  }

  export const SandboxManager: {
    isSupportedPlatform(): boolean;
    checkDependencies(): { errors: string[] };
    initialize(policy: SandboxPolicy): Promise<void>;
    wrapWithSandbox(command: string, shell: undefined, policy: SandboxPolicy): Promise<string>;
  };
}
