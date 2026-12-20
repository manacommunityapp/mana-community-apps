import { useQuery } from '@tanstack/react-query';
import { gateReviewService } from '@/services/gateReviewService';

export const GATE_REVIEWS_KEY = ['gate-reviews'];

export const useGateReviews = () => useQuery({ queryKey: GATE_REVIEWS_KEY, queryFn: gateReviewService.list });
