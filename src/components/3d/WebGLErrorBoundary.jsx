import React from 'react';

export default class WebGLErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.warn('[WebGL Fallback] 3D scene failed to load, falling back to 2D gradient backdrop:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 bg-radial from-brand-red/10 via-brand-black to-brand-black pointer-events-none flex items-center justify-center">
          <div className="w-[500px] h-[500px] rounded-full bg-brand-red/15 blur-[120px]" />
        </div>
      );
    }
    return this.props.children;
  }
}
