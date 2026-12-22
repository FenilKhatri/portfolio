import About from "@/components/About";
import Contact from "@/components/Contact";
import Cursor from "@/components/Cursor";
import Curtain from "@/components/Curtain";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import { Method, Path, Stack } from "@/components/Lists";
import StageHost from "@/components/StageHost";
import Work from "@/components/Work";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Work />
        <Stack />
        <About />
        <Method />
        <Path />
        <Contact />
      </main>
      <StageHost />
      <Curtain />
      <Cursor />
    </>
  );
}
