import { Route, Routes } from "react-router";
import { ListingPage } from "./listing-page.tsx";
import { PostPage } from "./post-page.tsx";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<ListingPage />} />
      <Route path="/posts/:slug" element={<PostPage />} />
    </Routes>
  );
}
