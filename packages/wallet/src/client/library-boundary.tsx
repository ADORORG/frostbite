"use client";

import { Component, type ReactNode } from "react";

import { WalletLibraryUnavailableError } from "./connection-errors.ts";

interface LibraryBoundaryProps {
  readonly children: ReactNode;
  readonly onFailure: (error: WalletLibraryUnavailableError) => void;
}

// Stands between the wallet library and the rest of the app: when the library cannot be downloaded (or fails as it starts), the app
// is told, and keeps what it has, instead of the error reaching the app's own error page.
export class LibraryBoundary extends Component<
  LibraryBoundaryProps,
  { readonly failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(cause: Error) {
    this.props.onFailure(new WalletLibraryUnavailableError({ cause }));
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
