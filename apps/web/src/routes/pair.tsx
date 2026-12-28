import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import {
  HostedPairingRouteSurface,
  PairingPendingSurface,
  PairingRouteSurface,
} from "../components/auth/PairingRouteSurface";
import { useNewThreadHandler } from "../hooks/useHandleNewThread";
import { readPairLaunchContext } from "../pairLaunchContext";
import { usePrimaryEnvironment } from "../state/environments";
import { useEnvironmentShellHasSnapshot } from "../state/shell";
import { useProjects } from "../state/entities";

export const Route = createFileRoute("/pair")({
  beforeLoad: async ({ context }) => {
    const { authGateState } = context;
    if (authGateState.status === "hosted-pairing") {
      return {
        authGateState,
      };
    }

    if (
      authGateState.status === "guest" ||
      authGateState.status === "hosted-static" ||
      (authGateState.status === "authenticated" &&
        readPairLaunchContext(window.location.hash) === null)
    ) {
      throw redirect({ to: "/", replace: true });
    }
    return {
      authGateState,
    };
  },
  component: PairRouteView,
  pendingComponent: PairRoutePendingView,
});

function PairRouteView() {
  const { authGateState } = Route.useRouteContext();
  const router = useRouter();
  const handleNewThread = useNewThreadHandler();
  const projects = useProjects();
  const [launchContext] = useState(() => readPairLaunchContext(window.location.hash));
  const primary = usePrimaryEnvironment();
  const ready = useEnvironmentShellHasSnapshot(primary?.environmentId ?? null);
  const launchProject = projects.find(
    (project) =>
      project.environmentId === primary?.environmentId && project.id === launchContext?.projectId,
  );
  const didLaunchAuthenticatedProject = useRef(false);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Navigate once when the authenticated primary snapshot resolves the external launch URL.
  useEffect(() => {
    if (
      authGateState?.status !== "authenticated" ||
      !ready ||
      didLaunchAuthenticatedProject.current
    ) {
      return;
    }
    didLaunchAuthenticatedProject.current = true;
    if (!launchProject) {
      void router.navigate({ to: "/", replace: true });
      return;
    }
    void handleNewThread(scopeProjectRef(launchProject.environmentId, launchProject.id), {
      replace: true,
      ...(launchContext?.branch ? { branch: launchContext.branch } : {}),
      ...(launchContext?.worktreePath
        ? { worktreePath: launchContext.worktreePath, envMode: "worktree" }
        : {}),
    });
  }, [authGateState?.status, handleNewThread, launchContext, launchProject, ready, router]);

  if (!authGateState) {
    return null;
  }

  if (authGateState.status === "hosted-pairing") {
    return <HostedPairingRouteSurface />;
  }

  if (authGateState.status === "authenticated") {
    return <PairRoutePendingView />;
  }

  return (
    <PairingRouteSurface
      auth={authGateState.auth}
      onAuthenticated={() => {
        if (launchContext?.projectId) {
          window.location.reload();
          return;
        }
        router.history.replace("/");
        router.history.flush();
        window.location.reload();
      }}
      {...(authGateState.errorMessage ? { initialErrorMessage: authGateState.errorMessage } : {})}
    />
  );
}

function PairRoutePendingView() {
  return <PairingPendingSurface />;
}
