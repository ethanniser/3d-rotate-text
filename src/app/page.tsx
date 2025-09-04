"use client";

import Letter3DSwap from "@/components/fancy/text/letter-3d-swap";
import TextRotate from "@/components/fancy/text/text-rotate";

export default function Preview() {
  return (
    <div className="w-dvw h-dvh text-5xl flex flex-col items-center justify-center gap-10">
      <TextRotate
        texts={[
          "The Next Viral Idea",
          "Your Passion Project",
          "Your New Identity",
          "Something Legendary",
          "Your Next Side Hustle",
          "Your Boldest Idea Yet",
          "Your Personal Brand",
          "Your Portfolio Site",
          "That Business Idea",
          "An Online Storefront",
          "A Future Success Story",
        ]}
        mainClassName=""
        staggerFrom={"last"}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "-120%" }}
        staggerDuration={0.025}
        splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1 md:pb-1"
        transition={{ type: "spring", damping: 30, stiffness: 400 }}
        rotationInterval={2000}
      />
      <Letter3DSwap
        mainClassName=""
        frontFaceClassName={`bg-background text-foreground`}
        secondFaceClassName={`bg-background text-foreground`}
        rotateDirection="top"
        staggerDuration={0.03}
        staggerFrom="first"
        transition={{
          type: "spring",
          damping: 25,
          stiffness: 160,
        }}
      >
        SET YOUR MIND TO IT
      </Letter3DSwap>
    </div>
  );
}
