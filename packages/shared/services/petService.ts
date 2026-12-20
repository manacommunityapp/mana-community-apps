import api from './apiClient';

export interface PetDto {
  id: number;
  name: string;
  type: 'DOG' | 'CAT' | 'BIRD' | 'OTHER';
  breed: string;
  ownerName: string;
  ownerFlat: string;
  vaccinated: boolean;
  age: string;
  avatarUrl?: string;
  microchipId?: string;
}

export interface PetServiceDto {
  id: number;
  name: string;
  type: string;
  provider: string;
  flat: string;
  price: string;
  rating: number;
  phone?: string;
}

export interface LostFoundPetDto {
  id: number;
  title: string;
  petName: string;
  type: 'LOST' | 'FOUND';
  description: string;
  contactName: string;
  contactPhone: string;
  date: string;
  status: 'OPEN' | 'RESOLVED';
  lastSeenLocation?: string;
  lastSeenTime?: string;
}

export interface RegisterPetRequest {
  name: string;
  type: 'DOG' | 'CAT' | 'BIRD' | 'OTHER';
  breed: string;
  ownerName: string;
  ownerFlat: string;
  vaccinated: boolean;
  age: string;
}

export const petService = {
  async getPets(): Promise<PetDto[]> {
    const res = await api.get<PetDto[]>('/pets');
    return Array.isArray(res.data) ? res.data : [];
  },

  async registerPet(data: RegisterPetRequest): Promise<PetDto> {
    const res = await api.post<PetDto>('/pets', data);
    return res.data;
  },

  async getPetServices(): Promise<PetServiceDto[]> {
    const res = await api.get<PetServiceDto[]>('/pets/services');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getLostAndFound(): Promise<LostFoundPetDto[]> {
    const res = await api.get<LostFoundPetDto[]>('/pets/lost-found');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getLostFound(): Promise<LostFoundPetDto[]> {
    return this.getLostAndFound();
  },
};
