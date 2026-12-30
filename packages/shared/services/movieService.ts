import api from './apiClient';

export type MovieLanguage = 'Hindi' | 'English' | 'Tamil' | 'Telugu' | 'Malayalam' | 'Kannada';
export type MovieGenre = 'Action' | 'Drama' | 'Comedy' | 'Thriller' | 'Romance' | 'Sci-Fi' | 'Horror' | 'Family' | 'Animation' | 'Fantasy';
export type SeatType = 'CLASSIC' | 'PREMIUM' | 'RECLINER';
export type SeatStatus = 'AVAILABLE' | 'OCCUPIED' | 'SELECTED' | 'BLOCKED';

export interface Movie {
  id: string;
  title: string;
  language: MovieLanguage;
  genre: MovieGenre[];
  rating: string;
  duration_mins: number;
  poster_emoji: string;
  backdrop_color: string;
  cast: string;
  director: string;
  release_date: string;
  certificate: 'U' | 'UA' | 'A';
  status: 'NOW_SHOWING' | 'COMING_SOON';
}

export interface Showtime {
  id: string;
  movie_id: string;
  theater: string;
  theater_screen: string;
  date: string;
  time: string;
  price_classic: number;
  price_premium: number;
  price_recliner: number;
  available_seats: number;
  total_seats: number;
  format: '2D' | '3D' | 'IMAX' | '4DX';
}

export interface SeatRow {
  row: string;
  seat_type: SeatType;
  seats: { number: number; status: SeatStatus }[];
}

export interface BookingResult {
  booking_id: string;
  upi_intent_url: string | null;
  phone_pe_url: string | null;
  transaction_ref: string;
  amount: number;
  seats: string[];
  qr_data: string;
}

// ── Service ───────────────────────────────────────────────────────

export const movieService = {
  async getMovies(): Promise<{ now_showing: Movie[]; coming_soon: Movie[] }> {
    const res = await api.get<{ now_showing: Movie[]; coming_soon: Movie[] }>('/movies');
    return res.data ?? { now_showing: [], coming_soon: [] };
  },

  async getShowtimes(movieId: string): Promise<Showtime[]> {
    const res = await api.get<Showtime[]>(`/movies/${movieId}/showtimes`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async getSeatLayout(showtimeId: string): Promise<SeatRow[]> {
    const res = await api.get<SeatRow[]>(`/movies/showtimes/${showtimeId}/seats`);
    return Array.isArray(res.data) ? res.data : [];
  },

  async bookTickets(payload: {
    showtime_id: string;
    movie_id: string;
    seats: string[];
    seat_type: SeatType;
    amount: number;
  }): Promise<BookingResult> {
    const res = await api.post<any>('/movies/book', payload);
    const data = res.data;
    const bookingId = data?.booking_id ?? data?.bookingId;
    if (!bookingId) {
      throw new Error('Ticket booking could not be initiated: server did not return a booking ID.');
    }
    return {
      booking_id: bookingId,
      upi_intent_url: data.upi_intent_url ?? data.upiIntentUrl ?? null,
      phone_pe_url: data.phone_pe_url ?? data.phonePeUrl ?? null,
      transaction_ref: data.transaction_ref ?? data.transactionRef ?? '',
      amount: data.amount ?? payload.amount,
      seats: data.seats ?? payload.seats,
      qr_data: data.qr_data ?? data.qrData ?? '',
    };
  },
};
