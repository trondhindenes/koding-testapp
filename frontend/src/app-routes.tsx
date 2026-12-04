import { Route, Routes } from "react-router";
import { ListingPage } from "./listing-page.tsx";
import { NotFoundPage } from "./not-found-page.tsx";
import { PostPage } from "./post-page.tsx";
import { SiteFooter } from "./site-footer.tsx";

export function AppRoutes() {
  return (
    <>
      <Routes>
        <Route path="/" element={<ListingPage />} />
        <Route path="/posts/:slug" element={<PostPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <SiteFooter />
    </>
  );
}
