/**
 * Card Controller Tests
 * 
 * Tests für die HTTP-Handler der Card-Funktionalität mit user-basierte Operationen
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Response, NextFunction } from 'express'
import * as cardController from '../src/controllers/cardController'
import { AuthenticatedRequest } from '../src/types/authTypes'

// Mock für cardService
vi.mock('../src/services/cardService', () => ({
  getUserCards: vi.fn(),
  getUserCard: vi.fn(),
  createUserCard: vi.fn(),
  updateUserCard: vi.fn(),
  deleteUserCard: vi.fn(),
  getUserCardsByFolder: vi.fn()
}))

// Mock für folderService
vi.mock('../src/services/folderService', () => ({
  verifyFolderOwnership: vi.fn()
}))

// Import der gemockten Services
import * as cardService from '../src/services/cardService'
import { verifyFolderOwnership } from '../src/services/folderService'
import { AppError } from '../src/utils/AppError'

describe('Card Controller', () => {
  // Mock AuthenticatedRequest, Response und NextFunction
  let mockRequest: Partial<AuthenticatedRequest>
  let mockResponse: Partial<Response>
  let mockNext: NextFunction

  beforeEach(() => {
    // Reset alle Mocks vor jedem Test
    vi.clearAllMocks()

    // Setup Mock-Objekte
    mockRequest = {
      user: {
        id: 'user-123',
        username: 'testuser',
        email: 'test@example.com',
        created_at: '2025-01-01T10:00:00Z',
        updated_at: '2025-01-01T10:00:00Z'
      },
      query: {},
      params: {},
      body: {}
    }

    mockResponse = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis()
    }

    mockNext = vi.fn()
  })

  describe('getAllCards', () => {
    it('forwards a 403 without listing cards from an unowned folder', async () => {
      mockRequest.query = { folderId: '00000000-0000-4000-8000-000000000001' }
      vi.mocked(verifyFolderOwnership).mockResolvedValue(false)
      await cardController.getAllCards(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext)
      expect(mockNext).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }))
      expect(vi.mocked(mockNext).mock.calls[0][0]).toBeInstanceOf(AppError)
      expect(cardService.getUserCards).not.toHaveBeenCalled()
    })

    it('should return cards with default pagination when no query params provided', async () => {
      // Arrange
      const mockCards = [
        {
          id: '1',
          title: 'Test Card 1',
          question: 'What is testing?',
          answer: 'Testing is important',
          currentLearningLevel: 0,
          createdAt: '2025-01-01T10:00:00Z',
          tags: ['test'],
          folderId: 'folder-1'
        },
        {
          id: '2',
          title: 'Test Card 2',
          question: 'Why test?',
          answer: 'To ensure quality',
          currentLearningLevel: 1,
          createdAt: '2025-01-02T10:00:00Z',
          tags: ['quality'],
          folderId: 'folder-1'
        }
      ]

      const mockServiceResult = {
        cards: mockCards,
        total: 2
      }

      // Mock der Service-Funktion
      const mockGetUserCards = vi.mocked(cardService.getUserCards)
      mockGetUserCards.mockResolvedValue(mockServiceResult)

      // Act
      await cardController.getAllCards(
        mockRequest as AuthenticatedRequest,
        mockResponse as Response,
        mockNext
      )

      // Assert
      expect(mockGetUserCards).toHaveBeenCalledWith('user-123', {
        folderId: undefined,
        tags: undefined,
        title: undefined,
        limit: 20,
        offset: 0,
        sortBy: undefined,
        order: undefined
      })

      expect(mockResponse.status).toHaveBeenCalledWith(200)
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'success',
        results: 2,
        limit: 20,
        offset: 0,
        total: 2,
        data: { cards: mockCards }
      })

      expect(mockNext).not.toHaveBeenCalled()
    })

    it('forwards a 404 without sending a success response when the card is absent', async () => {
      mockRequest.params = { id: '00000000-0000-4000-8000-000000000001' }
      vi.mocked(cardService.getUserCard).mockResolvedValue(null)
      await cardController.getCardById(mockRequest as AuthenticatedRequest, mockResponse as Response, mockNext)
      expect(vi.mocked(mockNext).mock.calls[0][0]).toBeInstanceOf(AppError)
      expect(mockNext).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }))
      expect(mockResponse.json).not.toHaveBeenCalled()
    })
  })
})
