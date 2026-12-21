from agents.base_agent import BaseAgent
from environment import Environment

if __name__ == '__main__':
    print('AETHER system initializing...')
    env = Environment()
    agent = BaseAgent('AetherAgent')
    print('Agent and environment ready.')
