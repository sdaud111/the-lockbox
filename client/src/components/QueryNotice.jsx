import { siteContent } from "../config/siteContent";
import Button from "./Button";
import Loader from "./Loader";

// Provides loading feedback and an explicit retry for a failed read.
export default function QueryNotice({
  query,
  centered = false,
  showLoading = true,
}) {
  if (query.loading && !query.retrying)
    return showLoading ? (
      <Loader label={siteContent.files.loading} centered={centered} />
    ) : null;
  if (!query.error) return null;
  return (
    <div>
      <Button
        compact
        variant="plain"
        onClick={query.refresh}
        loading={query.retrying}
      >
        {siteContent.files.retry}
      </Button>
    </div>
  );
}
