import { Component } from "react";
import { siteContent } from "../config/siteContent";
import { NoticeContext } from "../context/useNotice";
import Button from "./Button";

// Keeps the layout available if a route cannot render.
export default class RouteErrorBoundary extends Component {
  static contextType = NoticeContext;
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.context(siteContent.notices.pageError);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <section className="public-section grid gap-4 text-center">
        <h1 className="type-route-title">{siteContent.notices.pageHeading}</h1>
        <div>
          <Button
            variant="plain"
            onClick={() => {
              this.props.onRetry?.();
              this.setState({ failed: false });
            }}
          >
            {siteContent.files.retry}
          </Button>
        </div>
      </section>
    );
  }
}
