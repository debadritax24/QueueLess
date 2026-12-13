import { BlogAndCtaSection } from '@/components/landing/blog-cta-section';
import { CapabilitiesGridSection } from '@/components/landing/capabilities-grid-section';
import { FaqSection } from '@/components/landing/faq-section';
import { FeatureTrioSection } from '@/components/landing/feature-trio-section';
import { HeroSection } from '@/components/landing/hero-section';
import { PopularServicesSection } from '@/components/landing/popular-services-section';
import { PricingSection } from '@/components/landing/pricing-section';
import { SecurityMetricsSection } from '@/components/landing/security-metrics-section';
import { SlideDeckController } from '@/components/landing/slide-deck-controller';
import { SmartInsightsSection } from '@/components/landing/smart-insights-section';
import { TestimonialsCarouselSection } from '@/components/landing/testimonials-carousel-section';

export default function LandingPage() {
  return (
    <div>
      <SlideDeckController />
      <HeroSection />
      <FeatureTrioSection />
      <CapabilitiesGridSection />
      <PopularServicesSection />
      <SmartInsightsSection />
      <SecurityMetricsSection />
      <TestimonialsCarouselSection />
      <PricingSection />
      <FaqSection />
      <BlogAndCtaSection />
    </div>
  );
}
