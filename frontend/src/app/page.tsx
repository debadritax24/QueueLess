import { BenefitsSection } from '@/components/landing/benefits-section';
import { CategoriesSection } from '@/components/landing/categories-section';
import { FeaturedProvidersSection } from '@/components/landing/featured-providers-section';
import { HeroSection } from '@/components/landing/hero-section';
import { HowItWorksSection } from '@/components/landing/how-it-works-section';
import { ProviderCtaSection } from '@/components/landing/provider-cta-section';
import { ScrollShowcaseSection } from '@/components/landing/scroll-showcase-section';

export default function LandingPage() {
  return (
    <div>
      <HeroSection />
      <ScrollShowcaseSection />
      <CategoriesSection />
      <FeaturedProvidersSection />
      <HowItWorksSection />
      <BenefitsSection />
      <ProviderCtaSection />
    </div>
  );
}
