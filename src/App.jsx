
import {
  Route,
  Routes,
  Navigate,
} from "react-router-dom";

import Navbar from "./components/layout/Navbar";

import LandingPage from "./pages/LandingPage";
import UploadPage from "./pages/UploadPage";
import CustomizePage from "./pages/CustomizePage";
import GenerationPage from "./pages/GenerationPage";
import ResultsPage from "./pages/ResultsPage";

import useImageUpload from "./hooks/useImageUpload";
import useHeadshotGenerator from "./hooks/useHeadshotGenerator";
import useCustomization from "./hooks/useCustomization";

export default function App() {
  const upload = useImageUpload();

  const customization = useCustomization();

  const generator = useHeadshotGenerator();

  function handleStartOver() {
    generator.resetGeneration();
    upload.resetUpload();
    customization.resetPreferences();
  }

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-6">
        <Routes>
          <Route
            path="/"
            element={<LandingPage />}
          />

          <Route
            path="/upload"
            element={
              <UploadPage upload={upload} />
            }
          />

          <Route
            path="/customize"
            element={
              upload.isUploaded &&
              upload.cloudImage?.publicId ? (
                <CustomizePage
                  upload={upload}
                  generator={generator}
                  customization={customization}
                />
              ) : (
                <Navigate to="/upload" replace />
              )
            }
          />

          <Route
            path="/generation"
            element={
              <GenerationPage
                generator={generator}
              />
            }
          />

          <Route
            path="/results"
            element={
              <ResultsPage
                generator={generator}
                onStartOver={handleStartOver}
              />
            }
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </main>
    </div>
  );
}
