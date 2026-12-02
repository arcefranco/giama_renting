import { Outlet } from "react-router-dom";
import Header from "../components/Header/Header";
import ErrorBoundary from "../utils/ErrorBoundary";

const MainLayout = () => {
  return (
    <>
      <Header />
      <main>
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </>
  );
};

export default MainLayout;