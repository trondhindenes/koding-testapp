import { Route, Routes } from "react-router";
import { ListingPage } from "./listing-page.tsx";
import { NewPostPage } from "./new-post-page.tsx";
import { NotFoundPage } from "./not-found-page.tsx";
import { PostPage } from "./post-page.tsx";
import { SiteFooter } from "./site-footer.tsx";
import { SiteHeader } from "./site-header.tsx";

export function AppRoutes() {
  return (
    <>
      <SiteHeader />
      <Routes>
        <Route path="/" element={<ListingPage />} />
        <Route path="/new" element={<NewPostPage />} />
        <Route path="/posts/:slug" element={<PostPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <SiteFooter />
    </>
  );
}
