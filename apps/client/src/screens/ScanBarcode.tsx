import { useNavigate } from "react-router-dom";
import { AppBackButton } from "@/components/AppBackButton";
import { BarcodeScannerFlow } from "@/components/BarcodeScannerFlow";
import { MobileHeader } from "@/components/MobileHeader";
import { MobileLayout } from "@/components/MobileLayout";
import { useUIEnvironmentValue } from "@/hooks/useUIEnvironment";

const ScanBarcode = () => {
  const navigate = useNavigate();
  const compactNavigation = useUIEnvironmentValue(
    (environment) => environment.windowClass !== "expanded"
  );

  return (
    <MobileLayout>
      {compactNavigation && (
        <MobileHeader
          title="Scan Barcode"
          back={{
            label: "Back",
            ariaLabel: "Go back",
            fallbackPath: "/add-book",
          }}
        />
      )}
      <div className="app-page-scan">
        {!compactNavigation && (
          <AppBackButton
            label="Back"
            ariaLabel="Go back"
            fallbackPath="/add-book"
            showLabel
            variant="outline"
            className="mb-4 border-border/70 bg-card/45 shadow-none hover:bg-accent"
          />
        )}

        <section className="acquisition-page">
          <header className="acquisition-page__heading">
            <h2>Scan a book</h2>
          </header>
          <BarcodeScannerFlow
            onViewBook={(bookId) => navigate(`/book/${bookId}`)}
            onGoToLibrary={() => navigate("/my-books")}
          />
        </section>
      </div>
    </MobileLayout>
  );
};

export default ScanBarcode;
